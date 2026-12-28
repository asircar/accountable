"""The pipeline board and moving cards (PIPE-1, PIPE-3, spec 2.3 Positions)."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi import APIRouter
from sqlalchemy import Connection, and_, case, or_, select, update

from backend.app import clock
from backend.app.db import TRANSACTION, deals
from backend.app.routers import deals as deal_rules
from backend.app.rules import (
    CLOSED_STAGES,
    CLOSED_WINDOW_DAYS,
    OPEN_STAGES,
    STAGES,
    NotFound,
    RuleError,
    position_between,
)
from backend.app.schemas import DealSaved, MoveIn, Pipeline

router = APIRouter(tags=["pipeline"])

d = deals
STALE = "The cards around the drop have moved. Refresh the board and try again."


@router.get("/pipeline", response_model=Pipeline)
def pipeline(conn: Connection = TRANSACTION) -> dict[str, Any]:
    """Every open deal, plus won and lost deals closed in the last 30 days, in column order."""
    today = clock.today()
    since = today - timedelta(days=CLOSED_WINDOW_DAYS)
    stage_order = case({s: i for i, s in enumerate(STAGES)}, value=d.c.stage)
    query = (
        deal_rules.base_query()
        .where(or_(d.c.stage.in_(OPEN_STAGES), and_(d.c.stage.in_(CLOSED_STAGES), d.c.close_date >= since)))
        .order_by(stage_order, d.c.position, d.c.id)
    )
    rows = conn.execute(query).mappings().all()
    return {"items": [deal_rules.to_item(row) for row in rows], "today": today, "closed_since": since}


def _neighbour_position(conn: Connection, neighbour_id: int | None, deal_id: int, stage: str) -> float | None:
    if neighbour_id is None:
        return None
    if neighbour_id == deal_id:
        raise RuleError({"position": "A card can't be placed next to itself."})
    row = conn.execute(select(d.c.stage, d.c.position).where(d.c.id == neighbour_id)).first()
    if row is None or row.stage != stage:
        raise RuleError({"position": STALE})
    return row.position


def renumber(conn: Connection, stage: str, leave_out: int) -> None:
    """Spreads a column's positions out again when two get too close together."""
    ids = conn.scalars(
        select(d.c.id).where(and_(d.c.stage == stage, d.c.id != leave_out)).order_by(d.c.position, d.c.id)
    ).all()
    for number, deal_id in enumerate(ids, start=1):
        conn.execute(update(d).where(d.c.id == deal_id).values(position=float(number)))


@router.post("/deals/{deal_id}/move", response_model=DealSaved)
def move_deal(deal_id: int, body: MoveIn, conn: Connection = TRANSACTION) -> dict[str, Any]:
    """Changes a deal's stage and place in one step. `after_id` is the card that ends
    up just above it, `before_id` the card just below; either can be left out at the
    end of a column. A move is allowed even when the deal has no organization (plan,
    risk 12): there's no form to ask in, so the next save of its form asks."""
    current = conn.execute(select(d).where(d.c.id == deal_id)).mappings().first()
    if current is None:
        raise NotFound("deal")
    current = dict(current)
    stage = body.stage

    def place() -> float | None:
        above = _neighbour_position(conn, body.after_id, deal_id, stage)
        below = _neighbour_position(conn, body.before_id, deal_id, stage)
        if above is not None and below is not None and above >= below:
            raise RuleError({"position": STALE})
        # The neighbours must be next to each other now. If another card sits between
        # them, the board the drop was made on is out of date.
        if above is not None or below is not None:
            between = [d.c.stage == stage, d.c.id != deal_id]
            if above is not None:
                between.append(d.c.position > above)
            if below is not None:
                between.append(d.c.position < below)
            if conn.scalar(select(d.c.id).where(and_(*between)).limit(1)) is not None:
                raise RuleError({"position": STALE})
        if above is None and below is None:
            others = conn.scalar(select(d.c.id).where(and_(d.c.stage == stage, d.c.id != deal_id)).limit(1))
            return deal_rules.top_position(conn, stage) if others is not None else 1.0
        return position_between(above, below)

    position = place()
    if position is None:
        renumber(conn, stage, leave_out=deal_id)
        position = place()

    if stage != current["stage"]:
        extra = {**deal_rules.stage_change_values(current, stage), "position": position}
        became = deal_rules.change_stage(conn, current, stage, extra)
    else:
        conn.execute(update(d).where(d.c.id == deal_id).values(position=position, updated_at=clock.now()))
        became = None
    return {**deal_rules.get_detail(conn, deal_id), "became_customer": became}
