"""Activities and timelines (ACT-1 to ACT-6, concern 4)."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Query, Response
from sqlalchemy import ColumnElement, Connection, and_, delete, insert, or_, select, update

from backend.app import clock
from backend.app.db import TRANSACTION, activities, contacts, deals
from backend.app.rules import LOGGED_KINDS, NotFound, RuleError, follow_up_state
from backend.app.schemas import ActivityIn, Timeline, TimelineEntry

router = APIRouter(tags=["activities"])

a = activities
TIMELINE_PAGE = 50


def entry_query():
    return select(
        a,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    ).select_from(a.outerjoin(contacts, a.c.contact_id == contacts.c.id).outerjoin(deals, a.c.deal_id == deals.c.id))


def to_entry(row) -> dict[str, Any]:
    entry = dict(row)
    entry["follow_up_state"] = follow_up_state(entry["follow_up_date"], entry["follow_up_done"], clock.today())
    return entry


def get_entry(conn: Connection, activity_id: int) -> dict[str, Any]:
    row = conn.execute(entry_query().where(a.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound("activity")
    return to_entry(row)


def _cursor(entry: dict[str, Any]) -> str:
    return f"{entry['occurred_at'].isoformat()}~{entry['id']}"


def _parse_cursor(before: str) -> tuple[datetime, int]:
    try:
        when, _, ident = before.partition("~")
        return datetime.fromisoformat(when), int(ident)
    except ValueError as error:
        raise RuleError({"before": "That isn't a place in this timeline."}) from error


def timeline(conn: Connection, where: ColumnElement[bool], before: str | None) -> dict[str, Any]:
    """Newest first, 50 at a time. `before` is the time and id of the oldest entry
    already shown, so entries with the same time are neither skipped nor repeated."""
    query = entry_query().where(where)
    if before:
        when, ident = _parse_cursor(before)
        query = query.where(or_(a.c.occurred_at < when, and_(a.c.occurred_at == when, a.c.id < ident)))
    rows = conn.execute(query.order_by(a.c.occurred_at.desc(), a.c.id.desc()).limit(TIMELINE_PAGE + 1)).mappings().all()
    items = [to_entry(row) for row in rows[:TIMELINE_PAGE]]
    next_before = _cursor(items[-1]) if len(rows) > TIMELINE_PAGE else None
    return {"items": items, "next_before": next_before}


@router.get("/deals/{deal_id}/timeline", response_model=Timeline)
def deal_timeline(deal_id: int, before: str | None = Query(None), conn: Connection = TRANSACTION) -> dict[str, Any]:
    if conn.scalar(select(deals.c.id).where(deals.c.id == deal_id)) is None:
        raise NotFound("deal")
    return timeline(conn, a.c.deal_id == deal_id, before)


@router.get("/contacts/{contact_id}/timeline", response_model=Timeline)
def contact_timeline(
    contact_id: int, before: str | None = Query(None), conn: Connection = TRANSACTION
) -> dict[str, Any]:
    """Their own activities, plus the activities and stage changes of the deals
    they're the main contact for now (ACT-4, concern 4)."""
    if conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None:
        raise NotFound("contact")
    their_deals = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    return timeline(conn, or_(a.c.contact_id == contact_id, a.c.deal_id.in_(their_deals)), before)


def _clean_description(value: str | None) -> str | None:
    value = (value or "").strip()
    return value or None


@router.post("/activities", status_code=201, response_model=TimelineEntry)
def create_activity(body: ActivityIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    errors: dict[str, str] = {}
    if body.kind not in LOGGED_KINDS:
        errors["kind"] = "Choose note, call or email."
    if (body.contact_id is None) == (body.deal_id is None):
        errors["record"] = "Log the activity on one contact or one deal."
    elif body.contact_id is not None:
        if conn.scalar(select(contacts.c.id).where(contacts.c.id == body.contact_id)) is None:
            errors["contact_id"] = "That contact doesn't exist."
    elif conn.scalar(select(deals.c.id).where(deals.c.id == body.deal_id)) is None:
        errors["deal_id"] = "That deal doesn't exist."
    description = _clean_description(body.description)
    if not description:
        errors["description"] = "Enter what happened or what needs doing."
    if errors:
        raise RuleError(errors)
    now = clock.now()
    new_id = conn.execute(
        insert(a)
        .values(
            kind=body.kind,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=description,
            occurred_at=(body.occurred_at or now).replace(tzinfo=None, microsecond=0),
            follow_up_date=body.follow_up_date,
            follow_up_done=bool(body.follow_up_done),
            created_at=now,
            updated_at=now,
        )
        .returning(a.c.id)
    ).scalar_one()
    return get_entry(conn, new_id)


def _logged(conn: Connection, activity_id: int, action: str) -> dict[str, Any]:
    current = conn.execute(select(a).where(a.c.id == activity_id)).mappings().first()
    if current is None:
        raise NotFound("activity")
    if current["kind"] == "stage_change":
        raise RuleError({"kind": f"Stage changes are made by the app, so they can't be {action}."})
    return dict(current)


@router.patch("/activities/{activity_id}", response_model=TimelineEntry)
def update_activity(activity_id: int, body: ActivityIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    _logged(conn, activity_id, "edited")
    sent = body.model_dump(exclude_unset=True)
    values: dict[str, Any] = {}
    errors: dict[str, str] = {}
    if "contact_id" in sent or "deal_id" in sent:
        errors["record"] = "An activity stays on the contact or deal it was logged on."
    if "kind" in sent:
        if sent["kind"] not in LOGGED_KINDS:
            errors["kind"] = "Choose note, call or email."
        values["kind"] = sent["kind"]
    if "description" in sent:
        description = _clean_description(sent["description"])
        if not description:
            errors["description"] = "Enter what happened or what needs doing."
        values["description"] = description
    if "occurred_at" in sent:
        if sent["occurred_at"] is None:
            errors["occurred_at"] = "Enter when it happened."
        else:
            values["occurred_at"] = sent["occurred_at"].replace(tzinfo=None, microsecond=0)
    if "follow_up_date" in sent:
        values["follow_up_date"] = sent["follow_up_date"]
    if "follow_up_done" in sent:
        values["follow_up_done"] = bool(sent["follow_up_done"])
    if errors:
        raise RuleError(errors)
    if values:
        conn.execute(update(a).where(a.c.id == activity_id).values(**values, updated_at=clock.now()))
    return get_entry(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = TRANSACTION) -> Response:
    _logged(conn, activity_id, "deleted")
    conn.execute(delete(a).where(a.c.id == activity_id))
    return Response(status_code=204)
