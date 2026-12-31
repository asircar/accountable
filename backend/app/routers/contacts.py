"""Contacts: the table with its status filter, one contact, and deleting (DEL-3)."""

from __future__ import annotations

import re
from typing import Any, Literal

from fastapi import APIRouter, Query, Response
from sqlalchemy import Connection, case, delete, func, insert, select, update

from backend.app import clock
from backend.app.db import TRANSACTION, activities, contacts, deals, organizations
from backend.app.listing import ListParams, ListQuery, paginate
from backend.app.rules import STATUSES, NotFound, RuleError
from backend.app.schemas import Contact, ContactDetail, ContactIn, Page

router = APIRouter(tags=["contacts"])

c = contacts
o = organizations
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SORT_COLUMNS = {
    "name": func.lower(c.c.name),
    "status": case({s: i for i, s in enumerate(STATUSES)}, value=c.c.status),
    "organization": func.lower(o.c.name),
    "job_title": func.lower(c.c.job_title),
    "email": func.lower(c.c.email),
    "phone": c.c.phone,
}


def base_query():
    return select(c, o.c.name.label("organization_name")).select_from(c.outerjoin(o, c.c.organization_id == o.c.id))


def list_contacts_query(
    conn: Connection,
    params: ListParams,
    status: str | None = None,
    organization_id: int | None = None,
) -> dict[str, Any]:
    query = base_query()
    if status:
        query = query.where(c.c.status == status)
    if organization_id is not None:
        query = query.where(c.c.organization_id == organization_id)
    return paginate(
        conn,
        query,
        params=params,
        search_columns=[c.c.name, c.c.email, c.c.phone, c.c.job_title, o.c.name],
        sort_columns=SORT_COLUMNS,
        default_sort="name",
        tiebreak=c.c.id,
        to_item=dict,
    )


@router.get("/contacts", response_model=Page[Contact])
def list_contacts(
    params: ListQuery,
    status: Literal["lead", "qualified", "customer"] | None = Query(None),
    organization_id: int | None = Query(None),
    conn: Connection = TRANSACTION,
) -> dict[str, Any]:
    return list_contacts_query(conn, params, status, organization_id)


@router.get("/organizations/{organization_id}/contacts", response_model=Page[Contact])
def list_organization_contacts(
    organization_id: int, params: ListQuery, conn: Connection = TRANSACTION
) -> dict[str, Any]:
    if conn.scalar(select(o.c.id).where(o.c.id == organization_id)) is None:
        raise NotFound("organization")
    return list_contacts_query(conn, params, organization_id=organization_id)


def get_detail(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(base_query().where(c.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("contact")
    deal_count = conn.scalar(select(func.count()).where(deals.c.main_contact_id == contact_id))
    activity_count = conn.scalar(select(func.count()).where(activities.c.contact_id == contact_id))
    return {**row, "deal_count": deal_count, "activity_count": activity_count}


def _clean(value: str | None) -> str | None:
    value = (value or "").strip()
    return value or None


def _validate(conn: Connection, values: dict[str, Any]) -> dict[str, Any]:
    errors: dict[str, str] = {}
    name = _clean(values.get("name"))
    if not name:
        errors["name"] = "Enter the contact's name."
    email = _clean(values.get("email"))
    if email and not EMAIL.match(email):
        errors["email"] = "Enter an email address like name@example.com."
    organization_id = values.get("organization_id")
    if organization_id is not None and conn.scalar(select(o.c.id).where(o.c.id == organization_id)) is None:
        errors["organization_id"] = "That organization doesn't exist."
    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "email": email,
        "phone": _clean(values.get("phone")),
        "job_title": _clean(values.get("job_title")),
        "organization_id": organization_id,
        "status": values.get("status") or "lead",
    }


@router.post("/contacts", status_code=201, response_model=ContactDetail)
def create_contact(body: ContactIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    values = _validate(conn, body.model_dump())
    now = clock.now()
    new_id = conn.execute(insert(c).values(**values, created_at=now, updated_at=now).returning(c.c.id)).scalar_one()
    return get_detail(conn, new_id)


@router.get("/contacts/{contact_id}", response_model=ContactDetail)
def read_contact(contact_id: int, conn: Connection = TRANSACTION) -> dict[str, Any]:
    return get_detail(conn, contact_id)


@router.patch("/contacts/{contact_id}", response_model=ContactDetail)
def update_contact(contact_id: int, body: ContactIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    current = conn.execute(select(c).where(c.c.id == contact_id)).mappings().first()
    if current is None:
        raise NotFound("contact")
    values = _validate(conn, {**current, **body.model_dump(exclude_unset=True)})
    conn.execute(update(c).where(c.c.id == contact_id).values(**values, updated_at=clock.now()))
    return get_detail(conn, contact_id)


def unlink(conn: Connection, contact_id: int) -> None:
    """Their own activities go; the deals they were the main contact for stay, with none."""
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(update(deals).where(deals.c.main_contact_id == contact_id).values(main_contact_id=None))


def delete_row(conn: Connection, contact_id: int) -> None:
    conn.execute(delete(c).where(c.c.id == contact_id))


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = TRANSACTION) -> Response:
    if conn.scalar(select(c.c.id).where(c.c.id == contact_id)) is None:
        raise NotFound("contact")
    unlink(conn, contact_id)
    delete_row(conn, contact_id)
    return Response(status_code=204)
