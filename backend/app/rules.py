"""The business rules that don't need the database: stages and their probabilities,
the furthest stage, late deals, follow-up windows, card positions and month
arithmetic."""

from __future__ import annotations

from datetime import date, timedelta
from urllib.parse import urlsplit

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
FUNNEL_STAGES = ("new", "qualified", "proposal", "negotiation", "won")

STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

USUAL_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}

STATUSES = ("lead", "qualified", "customer")
LOGGED_KINDS = ("note", "call", "email")

FOLLOW_UP_DAYS = 7
CLOSED_WINDOW_DAYS = 30
MIN_POSITION_GAP = 1e-9


class RuleError(Exception):
    """A save that breaks a rule. Becomes a 422 reply with a message for each field."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


class NotFound(Exception):
    """A record that doesn't exist. Becomes a 404 reply."""

    def __init__(self, what: str = "record"):
        super().__init__(what)
        self.what = what


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def furthest_stage(current: str | None, new_stage: str) -> str:
    """The furthest of New to Won a deal has reached. Lost never counts (DEAL-11)."""
    if new_stage == "lost":
        return current or "new"
    if current is None:
        return new_stage
    return max(current, new_stage, key=FUNNEL_STAGES.index)


def funnel_reach(stage: str, furthest: str) -> str:
    """How far a deal counts in the funnel (concern 5). Only a deal that is won now
    counts at Won; any other deal counts up to the furthest open stage it reached."""
    if stage == "won":
        return "won"
    if furthest == "won":
        return "negotiation"
    return furthest


def is_late(stage: str, close_date: date, today: date) -> bool:
    """An open deal whose close date is before today (DEAL-8)."""
    return is_open(stage) and close_date < today


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """'overdue', 'today' or 'soon' for an open follow-up the dashboard shows, 'later'
    for one further ahead, and None when there's no open follow-up (ACT-5)."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    if follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS):
        return "soon"
    return "later"


def expected_cents(value_cents: int, probability: int, stage: str) -> int:
    """Value times probability, for open deals only (DEAL-9)."""
    if not is_open(stage):
        return 0
    return round(value_cents * probability / 100)


def moved_description(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_NAMES[from_stage]} to {STAGE_NAMES[to_stage]}"


def position_between(above: float | None, below: float | None) -> float | None:
    """The position for a card dropped between two others (spec 2.3). None means the
    gap is too small and the column needs renumbering first."""
    if above is None and below is None:
        return 1.0
    if above is None:
        return below - 1.0
    if below is None:
        return above + 1.0
    if below - above < MIN_POSITION_GAP:
        return None
    return (above + below) / 2


def month_start(day: date) -> date:
    return day.replace(day=1)


def add_months(day: date, months: int) -> date:
    """The same day `months` later (or earlier), kept within the month: Jan 31 plus
    one month is Feb 28, or Feb 29 in a leap year."""
    index = day.year * 12 + (day.month - 1) + months
    year, month = divmod(index, 12)
    month += 1
    return date(year, month, min(day.day, _days_in_month(year, month)))


def _days_in_month(year: int, month: int) -> int:
    next_first = date(year + (month == 12), month % 12 + 1, 1)
    return (next_first - timedelta(days=1)).day


def is_web_address(website: str) -> bool:
    """Whether a normalized website looks like http(s)://host.tld (ORG-1)."""
    parts = urlsplit(website)
    try:
        host = parts.hostname
    except ValueError:
        return False
    if parts.scheme not in ("http", "https") or not host:
        return False
    if any(ch.isspace() for ch in website):
        return False
    return host == "localhost" or ("." in host and not host.startswith(".") and not host.endswith("."))


def normalize_website(website: str | None) -> str | None:
    """Adds https:// to a website typed without it (ORG-1)."""
    if website is None:
        return None
    website = website.strip()
    if not website:
        return None
    if not website.lower().startswith(("http://", "https://")):
        website = "https://" + website
    return website
