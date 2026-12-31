"""The dashboard's figures (DASH-1 to DASH-7), as a handful of grouped queries.

Months are date ranges, not SQLite's own date functions, so the queries keep
working when the database moves to Postgres."""

from __future__ import annotations

from datetime import datetime, time, timedelta
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, and_, case, func, select

from backend.app import clock
from backend.app.db import TRANSACTION, activities, deals
from backend.app.routers.activities import entry_query, to_entry
from backend.app.rules import (
    FOLLOW_UP_DAYS,
    FUNNEL_STAGES,
    OPEN_STAGES,
    add_months,
    month_start,
)
from backend.app.schemas import Dashboard

router = APIRouter(tags=["dashboard"])

d = deals
a = activities
RECENT = 10


def _months(conn: Connection, today) -> list[dict[str, Any]]:
    this_month = month_start(today)
    starts = [add_months(this_month, i) for i in range(-11, 2)]
    won = d.c.stage == "won"
    columns = []
    for i in range(12):
        in_month = and_(d.c.close_date >= starts[i], d.c.close_date < starts[i + 1])
        columns.append(func.coalesce(func.sum(case((in_month, d.c.value_cents), else_=0)), 0).label(f"r{i}"))
        columns.append(func.coalesce(func.sum(case((in_month, 1), else_=0)), 0).label(f"c{i}"))
    row = (
        conn.execute(select(*columns).where(and_(won, d.c.close_date >= starts[0], d.c.close_date < starts[12])))
        .mappings()
        .one()
    )
    return [{"month": starts[i], "revenue_cents": row[f"r{i}"], "deals_won": row[f"c{i}"]} for i in range(12)]


def _open_by_stage(conn: Connection) -> list[dict[str, Any]]:
    rows = (
        conn.execute(
            select(
                d.c.stage,
                func.count().label("count"),
                func.sum(d.c.value_cents).label("value_cents"),
                func.sum(d.c.value_cents * d.c.probability).label("expected_x100"),
            )
            .where(d.c.stage.in_(OPEN_STAGES))
            .group_by(d.c.stage)
        )
        .mappings()
        .all()
    )
    found = {row["stage"]: row for row in rows}
    return [
        {
            "stage": stage,
            "count": found[stage]["count"] if stage in found else 0,
            "value_cents": found[stage]["value_cents"] if stage in found else 0,
            "expected_cents": round(found[stage]["expected_x100"] / 100) if stage in found else 0,
        }
        for stage in OPEN_STAGES
    ]


def _funnel(conn: Connection, today) -> list[dict[str, Any]]:
    """The value of the deals created in the last 12 months that reached each stage or
    a later one (concern 5). Only deals won now count at Won; any other deal counts up
    to the furthest open stage it reached."""
    index = {s: i for i, s in enumerate(FUNNEL_STAGES)}
    reach = case(
        (d.c.stage == "won", index["won"]),
        (d.c.furthest_stage == "won", index["negotiation"]),
        else_=case(index, value=d.c.furthest_stage),
    ).label("reach")
    since = datetime.combine(add_months(today, -12), time())
    rows = (
        conn.execute(
            select(reach, func.count().label("count"), func.sum(d.c.value_cents).label("value_cents"))
            .where(d.c.created_at >= since)
            .group_by(reach)
        )
        .mappings()
        .all()
    )
    steps = []
    previous_count = 0
    for i, stage in enumerate(FUNNEL_STAGES):
        reached = [row for row in rows if row["reach"] >= i]
        count = sum(row["count"] for row in reached)
        steps.append(
            {
                "stage": stage,
                "count": count,
                "value_cents": sum(row["value_cents"] for row in reached),
                "share_from_previous": count / previous_count if previous_count else None,
            }
        )
        previous_count = count
    return steps


def _follow_ups(conn: Connection, today) -> list[dict[str, Any]]:
    """Every open follow-up overdue or due in the next 7 days, overdue first, then by date."""
    rows = (
        conn.execute(
            entry_query()
            .where(
                and_(
                    a.c.follow_up_date.is_not(None),
                    a.c.follow_up_done.is_(False),
                    a.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
                )
            )
            .order_by(a.c.follow_up_date, a.c.occurred_at, a.c.id)
        )
        .mappings()
        .all()
    )
    return [to_entry(row) for row in rows]


def _recent(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(entry_query().order_by(a.c.occurred_at.desc(), a.c.id.desc()).limit(RECENT)).mappings().all()
    return [to_entry(row) for row in rows]


@router.get("/dashboard", response_model=Dashboard)
def dashboard(conn: Connection = TRANSACTION) -> dict[str, Any]:
    today = clock.today()
    months = _months(conn, today)
    pipeline = _open_by_stage(conn)
    headline = {
        "revenue_this_month_cents": months[-1]["revenue_cents"],
        "revenue_last_month_cents": months[-2]["revenue_cents"],
        "deals_won_this_month": months[-1]["deals_won"],
        "deals_won_last_month": months[-2]["deals_won"],
        "open_pipeline_cents": sum(s["value_cents"] for s in pipeline),
        "open_deal_count": sum(s["count"] for s in pipeline),
        "expected_cents": sum(s["expected_cents"] for s in pipeline),
    }
    return {
        "today": today,
        "headline": headline,
        "months": months,
        "pipeline": pipeline,
        "funnel": _funnel(conn, today),
        "follow_ups": _follow_ups(conn, today),
        "recent": _recent(conn),
    }
