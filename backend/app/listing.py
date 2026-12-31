"""The search, sort and paging every table shares (TAB-1 to TAB-3). The server does
all three, so a table is one page of rows and one count (spec 2.10)."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Annotated, Any, Literal

from fastapi import Depends, Query
from sqlalchemy import ColumnElement, Connection, Select, func, or_, select

from backend.app.rules import RuleError

PAGE_SIZE = 25
MAX_PAGE_SIZE = 100


@dataclass(frozen=True)
class ListParams:
    search: str | None
    sort: str | None
    dir: Literal["asc", "desc"]
    page: int
    page_size: int


def list_params(
    search: str | None = None,
    sort: str | None = None,
    dir: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
    page_size: int = Query(PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
) -> ListParams:
    """A FastAPI dependency for the list parameters in spec 2.4."""
    term = search.strip() if search else None
    return ListParams(search=term or None, sort=sort, dir=dir, page=page, page_size=page_size)


ListQuery = Annotated[ListParams, Depends(list_params)]


def text_matches(columns: Sequence[ColumnElement], term: str) -> ColumnElement[bool]:
    """Rows where any of the columns contains the term, ignoring case. `%` and `_`
    in the term are plain text."""
    lowered = term.lower()
    return or_(*(func.lower(column).contains(lowered, autoescape=True) for column in columns))


def paginate(
    conn: Connection,
    query: Select,
    *,
    params: ListParams,
    search_columns: Sequence[ColumnElement],
    sort_columns: Mapping[str, ColumnElement],
    default_sort: str,
    tiebreak: ColumnElement | Sequence[ColumnElement],
    to_item: Callable[[Mapping[str, Any]], Any],
) -> dict[str, Any]:
    if params.search:
        query = query.where(text_matches(search_columns, params.search))

    total = conn.scalar(select(func.count()).select_from(query.order_by(None).subquery()))

    key = params.sort or default_sort
    if key not in sort_columns:
        raise RuleError({"sort": "This table can't be sorted by that column."})
    column = sort_columns[key]
    ties = list(tiebreak) if isinstance(tiebreak, (list, tuple)) else [tiebreak]
    if params.dir == "desc":
        query = query.order_by(column.desc().nulls_last(), *(t.desc() for t in ties))
    else:
        query = query.order_by(column.asc().nulls_last(), *(t.asc() for t in ties))

    offset = (params.page - 1) * params.page_size
    rows = conn.execute(query.limit(params.page_size).offset(offset)).mappings().all()
    return {
        "items": [to_item(row) for row in rows],
        "total": total or 0,
        "page": params.page,
        "page_size": params.page_size,
    }
