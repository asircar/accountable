"""Deals: the table, one deal, and the rules for changing stage (DEAL-1 to DEAL-11)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.app import clock
from backend.app.db import TRANSACTION, activities, contacts, deals, organizations
from backend.app.listing import ListParams, ListQuery, paginate
from backend.app.rules import (
    CLOSED_STAGES,
    STAGES,
    USUAL_PROBABILITY,
    NotFound,
    RuleError,
    expected_cents,
    furthest_stage,
    is_late,
    moved_description,
)
from backend.app.schemas import Deal, DealDetail, DealIn, DealSaved, Page

router = APIRouter(tags=["deals"])

d = deals
o = organizations
mc = contacts.alias("main_contact")

SORT_COLUMNS = {
    "name": func.lower(d.c.name),
    "organization": func.lower(o.c.name),
    "main_contact": func.lower(mc.c.name),
    "stage": case({s: i for i, s in enumerate(STAGES)}, value=d.c.stage),
    "value": d.c.value_cents,
    "probability": d.c.probability,
    "close_date": d.c.close_date,
}


def base_query():
    return select(
        d,
        o.c.name.label("organization_name"),
        mc.c.name.label("main_contact_name"),
        mc.c.organization_id.label("main_contact_organization_id"),
    ).select_from(d.outerjoin(o, d.c.organization_id == o.c.id).outerjoin(mc, d.c.main_contact_id == mc.c.id))


def to_item(row) -> dict[str, Any]:
    item = dict(row)
    item["is_late"] = is_late(item["stage"], item["close_date"], clock.today())
    item["expected_cents"] = expected_cents(item["value_cents"], item["probability"], item["stage"])
    return item


def list_deals_query(
    conn: Connection,
    params: ListParams,
    organization_id: int | None = None,
    main_contact_id: int | None = None,
) -> dict[str, Any]:
    query = base_query()
    if organization_id is not None:
        query = query.where(d.c.organization_id == organization_id)
    if main_contact_id is not None:
        query = query.where(d.c.main_contact_id == main_contact_id)
    return paginate(
        conn,
        query,
        params=params,
        search_columns=[d.c.name, o.c.name, mc.c.name],
        sort_columns=SORT_COLUMNS,
        default_sort="stage",
        tiebreak=[d.c.close_date, d.c.id],
        to_item=to_item,
    )


@router.get("/deals", response_model=Page[Deal])
def list_deals(params: ListQuery, conn: Connection = TRANSACTION) -> dict[str, Any]:
    return list_deals_query(conn, params)


@router.get("/organizations/{organization_id}/deals", response_model=Page[Deal])
def list_organization_deals(organization_id: int, params: ListQuery, conn: Connection = TRANSACTION) -> dict[str, Any]:
    if conn.scalar(select(o.c.id).where(o.c.id == organization_id)) is None:
        raise NotFound("organization")
    return list_deals_query(conn, params, organization_id=organization_id)


@router.get("/contacts/{contact_id}/deals", response_model=Page[Deal])
def list_contact_deals(contact_id: int, params: ListQuery, conn: Connection = TRANSACTION) -> dict[str, Any]:
    if conn.scalar(select(contacts.c.id).where(contacts.c.id == contact_id)) is None:
        raise NotFound("contact")
    return list_deals_query(conn, params, main_contact_id=contact_id)


def get_detail(conn: Connection, deal_id: int) -> dict[str, Any]:
    row = conn.execute(base_query().where(d.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("deal")
    item = to_item(row)
    item["main_contact_mismatch"] = item["main_contact_id"] is not None and (
        item["main_contact_organization_id"] != item["organization_id"]
    )
    item["activity_count"] = conn.scalar(select(func.count()).where(activities.c.deal_id == deal_id))
    return item


# ---------- Rules ----------


MAX_VALUE_CENTS = 100_000_000_000_000  # $1,000,000,000,000


def _validate(conn: Connection, values: dict[str, Any], probability_required: bool = False) -> dict[str, Any]:
    """Checks a deal as it will be saved. A deal can't be saved without an
    organization (DEAL-1, DEAL-10), and its main contact must work there (DEAL-2)."""
    errors: dict[str, str] = {}
    name = (values.get("name") or "").strip()
    if not name:
        errors["name"] = "Enter a name for the deal."

    organization_id = values.get("organization_id")
    organization_name = None
    if organization_id is None:
        errors["organization_id"] = "Choose an organization."
    else:
        organization_name = conn.scalar(select(o.c.name).where(o.c.id == organization_id))
        if organization_name is None:
            errors["organization_id"] = "That organization doesn't exist."

    main_contact_id = values.get("main_contact_id")
    if main_contact_id is not None:
        contact = conn.execute(
            select(contacts.c.name, contacts.c.organization_id).where(contacts.c.id == main_contact_id)
        ).first()
        if contact is None:
            errors["main_contact_id"] = "That contact doesn't exist."
        elif organization_name is not None and contact.organization_id != organization_id:
            errors["main_contact_id"] = f"Choose a main contact who works at {organization_name}, or none."

    stage = values.get("stage")
    if stage not in STAGES:
        errors["stage"] = "Choose a stage."

    value = values.get("value_cents")
    if value is None or value < 0:
        errors["value_cents"] = "Enter a value of $0 or more."
    elif value > MAX_VALUE_CENTS:
        errors["value_cents"] = "Enter a value of $1,000,000,000,000 or less."

    probability = values.get("probability")
    if (probability is None and probability_required) or (probability is not None and not 0 <= probability <= 100):
        errors["probability"] = "Enter a probability from 0 to 100%."

    if values.get("close_date") is None:
        errors["close_date"] = "Choose a close date."

    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "organization_id": organization_id,
        "main_contact_id": main_contact_id,
        "stage": stage,
        "value_cents": value,
        "probability": probability,
        "close_date": values["close_date"],
    }


def closed_probability(stage: str, probability: int) -> int:
    """Won is always 100% and Lost always 0% (concern 10)."""
    if stage == "won":
        return 100
    if stage == "lost":
        return 0
    return probability


def top_position(conn: Connection, stage: str) -> float:
    """The position at the top of a column (PIPE-6)."""
    smallest = conn.scalar(select(func.min(d.c.position)).where(d.c.stage == stage))
    return 1.0 if smallest is None else smallest - 1.0


def stage_change_values(
    current: dict[str, Any], new_stage: str, *, probability: int | None = None, close_date=None
) -> dict[str, Any]:
    """What changes when a deal moves to another stage (DEAL-4, DEAL-5, DEAL-11).
    `probability` and `close_date` are values set by hand in the same save."""
    values: dict[str, Any] = {
        "stage": new_stage,
        "furthest_stage": furthest_stage(current["furthest_stage"], new_stage),
        "probability": closed_probability(
            new_stage, probability if probability is not None else USUAL_PROBABILITY[new_stage]
        ),
    }
    if new_stage in CLOSED_STAGES:
        values["close_date"] = close_date or clock.today()
    return values


def record_stage_change(conn: Connection, deal_id: int, from_stage: str, to_stage: str) -> None:
    """Adds "Moved from Proposal to Negotiation" to the deal's timeline (DEAL-7)."""
    now = clock.now()
    conn.execute(
        insert(activities).values(
            kind="stage_change",
            deal_id=deal_id,
            description=moved_description(from_stage, to_stage),
            from_stage=from_stage,
            to_stage=to_stage,
            occurred_at=now,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
        )
    )


def make_customer(conn: Connection, contact_id: int | None) -> dict[str, Any] | None:
    """A won deal's main contact becomes a customer (DEAL-6). Returns them if they
    weren't one already. Nothing ever changes them back."""
    if contact_id is None:
        return None
    contact = (
        conn.execute(select(contacts.c.id, contacts.c.name, contacts.c.status).where(contacts.c.id == contact_id))
        .mappings()
        .first()
    )
    if contact is None or contact["status"] == "customer":
        return None
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_at=clock.now()))
    return {"id": contact["id"], "name": contact["name"]}


def change_stage(conn: Connection, current: dict[str, Any], new_stage: str, extra: dict[str, Any]) -> dict | None:
    """Saves a change of stage with all its side effects, in the caller's transaction.
    Returns the contact who became a customer, if one did."""
    conn.execute(update(d).where(d.c.id == current["id"]).values(**extra, updated_at=clock.now()))
    record_stage_change(conn, current["id"], current["stage"], new_stage)
    if new_stage == "won":
        main_contact_id = extra.get("main_contact_id", current["main_contact_id"])
        return make_customer(conn, main_contact_id)
    return None


# ---------- Endpoints ----------


@router.post("/deals", status_code=201, response_model=DealSaved)
def create_deal(body: DealIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    values = _validate(conn, body.model_dump())
    stage = values["stage"]
    if values["probability"] is None:
        values["probability"] = USUAL_PROBABILITY[stage]
    values["probability"] = closed_probability(stage, values["probability"])
    now = clock.now()
    new_id = conn.execute(
        insert(d)
        .values(
            **values,
            furthest_stage=furthest_stage(None, stage),
            position=top_position(conn, stage),
            created_at=now,
            updated_at=now,
        )
        .returning(d.c.id)
    ).scalar_one()
    became = make_customer(conn, values["main_contact_id"]) if stage == "won" else None
    return {**get_detail(conn, new_id), "became_customer": became}


@router.get("/deals/{deal_id}", response_model=DealDetail)
def read_deal(deal_id: int, conn: Connection = TRANSACTION) -> dict[str, Any]:
    return get_detail(conn, deal_id)


@router.patch("/deals/{deal_id}", response_model=DealSaved)
def update_deal(deal_id: int, body: DealIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    current = conn.execute(select(d).where(d.c.id == deal_id)).mappings().first()
    if current is None:
        raise NotFound("deal")
    current = dict(current)
    sent = body.model_dump(exclude_unset=True)
    values = _validate(conn, {**current, **sent}, probability_required=True)
    new_stage = values["stage"]

    if new_stage != current["stage"]:
        # A probability or close date sent with the change is set by hand. The deal
        # form fills in the new stage's usual ones, so an untouched form agrees.
        probability = sent.get("probability")
        close_date = sent.get("close_date")
        extra = {
            **{k: v for k, v in values.items() if k not in ("stage", "probability", "close_date")},
            "close_date": values["close_date"],
            **stage_change_values(current, new_stage, probability=probability, close_date=close_date),
            "position": top_position(conn, new_stage),
        }
        became = change_stage(conn, current, new_stage, extra)
    else:
        values["probability"] = closed_probability(new_stage, values["probability"])
        conn.execute(update(d).where(d.c.id == deal_id).values(**values, updated_at=clock.now()))
        became = None
    return {**get_detail(conn, deal_id), "became_customer": became}


def delete_activities(conn: Connection, deal_id: int) -> None:
    """A deal's activities, including its stage changes, go with it (DEL-4)."""
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))


def delete_row(conn: Connection, deal_id: int) -> None:
    conn.execute(delete(d).where(d.c.id == deal_id))


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = TRANSACTION) -> Response:
    if conn.scalar(select(d.c.id).where(d.c.id == deal_id)) is None:
        raise NotFound("deal")
    delete_activities(conn, deal_id)
    delete_row(conn, deal_id)
    return Response(status_code=204)
