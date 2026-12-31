"""Organizations: the table, one organization, and deleting with unlinking (DEL-2)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Response
from sqlalchemy import Connection, and_, case, delete, func, insert, select, update

from backend.app import clock
from backend.app.db import TRANSACTION, contacts, deals, organizations
from backend.app.listing import ListQuery, paginate
from backend.app.rules import OPEN_STAGES, NotFound, RuleError, is_web_address, normalize_website
from backend.app.schemas import Organization, OrganizationDetail, OrganizationIn, Page

router = APIRouter(tags=["organizations"])

o = organizations

contact_count = (
    select(func.count()).where(contacts.c.organization_id == o.c.id).scalar_subquery().label("contact_count")
)
open_deal_count = (
    select(func.count())
    .where(and_(deals.c.organization_id == o.c.id, deals.c.stage.in_(OPEN_STAGES)))
    .scalar_subquery()
    .label("open_deal_count")
)
open_pipeline_cents = (
    select(func.coalesce(func.sum(deals.c.value_cents), 0))
    .where(and_(deals.c.organization_id == o.c.id, deals.c.stage.in_(OPEN_STAGES)))
    .scalar_subquery()
    .label("open_pipeline_cents")
)

SORT_COLUMNS = {
    "name": func.lower(o.c.name),
    "industry": func.lower(o.c.industry),
    "website": func.lower(o.c.website),
    "contacts": contact_count,
    "open_deals": open_deal_count,
    "open_pipeline": open_pipeline_cents,
}


def _row(row) -> dict[str, Any]:
    return dict(row)


@router.get("/organizations", response_model=Page[Organization])
def list_organizations(params: ListQuery, conn: Connection = TRANSACTION) -> dict[str, Any]:
    query = select(o, contact_count, open_deal_count, open_pipeline_cents)
    return paginate(
        conn,
        query,
        params=params,
        search_columns=[o.c.name, o.c.industry, o.c.website],
        sort_columns=SORT_COLUMNS,
        default_sort="name",
        tiebreak=o.c.id,
        to_item=_row,
    )


def get_detail(conn: Connection, organization_id: int) -> dict[str, Any]:
    row = (
        conn.execute(select(o, contact_count, open_deal_count, open_pipeline_cents).where(o.c.id == organization_id))
        .mappings()
        .first()
    )
    if row is None:
        raise NotFound("organization")
    is_open = deals.c.stage.in_(OPEN_STAGES)
    is_won = deals.c.stage == "won"
    totals = (
        conn.execute(
            select(
                func.count().label("deal_count"),
                func.coalesce(func.sum(case((is_open, deals.c.value_cents * deals.c.probability), else_=0)), 0).label(
                    "open_expected_x100"
                ),
                func.coalesce(func.sum(case((is_won, deals.c.value_cents), else_=0)), 0).label("won_revenue_cents"),
                func.coalesce(func.sum(case((is_won, 1), else_=0)), 0).label("won_deal_count"),
            ).where(deals.c.organization_id == organization_id)
        )
        .mappings()
        .one()
    )
    return {
        **row,
        "deal_count": totals["deal_count"],
        "open_expected_cents": round(totals["open_expected_x100"] / 100),
        "won_revenue_cents": totals["won_revenue_cents"],
        "won_deal_count": totals["won_deal_count"],
    }


def _validate(conn: Connection, values: dict[str, Any], organization_id: int | None) -> dict[str, Any]:
    errors: dict[str, str] = {}
    name = (values.get("name") or "").strip()
    if not name:
        errors["name"] = "Enter a name for the organization."
    else:
        clash = select(o.c.id).where(func.lower(o.c.name) == name.lower())
        if organization_id is not None:
            clash = clash.where(o.c.id != organization_id)
        if conn.scalar(clash) is not None:
            errors["name"] = f"An organization called {name} already exists."
    website = normalize_website(values.get("website"))
    if website is not None and not is_web_address(website):
        errors["website"] = "Enter a web address like example.com."
    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "website": website,
        "industry": (values.get("industry") or "").strip() or None,
        "notes": (values.get("notes") or "").strip() or None,
    }


@router.post("/organizations", status_code=201, response_model=OrganizationDetail)
def create_organization(body: OrganizationIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    values = _validate(conn, body.model_dump(), None)
    now = clock.now()
    new_id = conn.execute(insert(o).values(**values, created_at=now, updated_at=now).returning(o.c.id)).scalar_one()
    return get_detail(conn, new_id)


@router.get("/organizations/{organization_id}", response_model=OrganizationDetail)
def read_organization(organization_id: int, conn: Connection = TRANSACTION) -> dict[str, Any]:
    return get_detail(conn, organization_id)


@router.patch("/organizations/{organization_id}", response_model=OrganizationDetail)
def update_organization(organization_id: int, body: OrganizationIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    current = conn.execute(select(o).where(o.c.id == organization_id)).mappings().first()
    if current is None:
        raise NotFound("organization")
    merged = {**current, **body.model_dump(exclude_unset=True)}
    values = _validate(conn, merged, organization_id)
    conn.execute(update(o).where(o.c.id == organization_id).values(**values, updated_at=clock.now()))
    return get_detail(conn, organization_id)


def unlink(conn: Connection, organization_id: int) -> None:
    """Its contacts are left with no organization, and its deals show No organization."""
    conn.execute(update(contacts).where(contacts.c.organization_id == organization_id).values(organization_id=None))
    conn.execute(update(deals).where(deals.c.organization_id == organization_id).values(organization_id=None))


def delete_row(conn: Connection, organization_id: int) -> None:
    conn.execute(delete(o).where(o.c.id == organization_id))


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(organization_id: int, conn: Connection = TRANSACTION) -> Response:
    if conn.scalar(select(o.c.id).where(o.c.id == organization_id)) is None:
        raise NotFound("organization")
    unlink(conn, organization_id)
    delete_row(conn, organization_id)
    return Response(status_code=204)
