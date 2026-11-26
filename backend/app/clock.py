"""Today and now, in the computer's own time zone. Every date that decides something
(late, overdue, due soon, closed in the last 30 days) comes from here, so every
screen agrees. Tests can fix the date."""

from __future__ import annotations

from datetime import date, datetime, time

_fixed: datetime | None = None


def today() -> date:
    return now().date()


def now() -> datetime:
    if _fixed is not None:
        return _fixed
    return datetime.now().replace(microsecond=0)


def freeze(day: date, at: time = time(12, 0)) -> None:
    """Fix today (and now) for tests."""
    global _fixed
    _fixed = datetime.combine(day, at)


def unfreeze() -> None:
    global _fixed
    _fixed = None
