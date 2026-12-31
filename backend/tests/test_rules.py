"""The rules that don't need the database."""

from __future__ import annotations

from datetime import date

import pytest

from backend.app import rules

TODAY = date(2026, 11, 25)


def test_usual_probabilities_and_open_stages():
    assert rules.USUAL_PROBABILITY == {
        "new": 5,
        "qualified": 20,
        "proposal": 40,
        "negotiation": 70,
        "won": 100,
        "lost": 0,
    }
    assert rules.OPEN_STAGES == ("new", "qualified", "proposal", "negotiation")
    assert [rules.STAGE_NAMES[s] for s in rules.STAGES] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost",
    ]


def test_furthest_stage_only_goes_up_and_lost_never_counts():
    assert rules.furthest_stage(None, "qualified") == "qualified"
    assert rules.furthest_stage("proposal", "new") == "proposal"
    assert rules.furthest_stage("qualified", "negotiation") == "negotiation"
    assert rules.furthest_stage("negotiation", "lost") == "negotiation"
    assert rules.furthest_stage(None, "lost") == "new"
    assert rules.furthest_stage("negotiation", "won") == "won"


def test_funnel_reach_counts_only_won_deals_at_won():
    assert rules.funnel_reach("won", "won") == "won"
    assert rules.funnel_reach("lost", "proposal") == "proposal"
    assert rules.funnel_reach("lost", "won") == "negotiation"
    assert rules.funnel_reach("qualified", "won") == "negotiation"


def test_late_is_an_open_deal_closing_before_today():
    yesterday = date(2026, 11, 24)
    assert rules.is_late("proposal", yesterday, TODAY)
    assert not rules.is_late("proposal", TODAY, TODAY)
    assert not rules.is_late("won", yesterday, TODAY)
    assert not rules.is_late("lost", yesterday, TODAY)


@pytest.mark.parametrize(
    ("follow_up", "done", "state"),
    [
        (date(2026, 11, 24), False, "overdue"),
        (date(2026, 11, 25), False, "today"),
        (date(2026, 11, 26), False, "soon"),
        (date(2026, 12, 2), False, "soon"),
        (date(2026, 12, 3), False, "later"),
        (date(2026, 11, 20), True, None),
        (None, False, None),
    ],
)
def test_follow_up_windows(follow_up, done, state):
    assert rules.follow_up_state(follow_up, done, TODAY) == state


def test_expected_revenue_is_for_open_deals_only():
    assert rules.expected_cents(1_000_000, 40, "proposal") == 400_000
    assert rules.expected_cents(333, 5, "new") == 17
    assert rules.expected_cents(1_000_000, 100, "won") == 0
    assert rules.expected_cents(1_000_000, 0, "lost") == 0


def test_moved_description():
    assert rules.moved_description("proposal", "negotiation") == "Moved from Proposal to Negotiation"


def test_positions_between_cards():
    assert rules.position_between(None, None) == 1.0
    assert rules.position_between(None, 3.0) == 2.0
    assert rules.position_between(3.0, None) == 4.0
    assert rules.position_between(1.0, 2.0) == 1.5
    assert rules.position_between(1.0, 1.0 + 1e-12) is None


@pytest.mark.parametrize(
    ("start", "months", "result"),
    [
        (date(2026, 1, 31), 1, date(2026, 2, 28)),
        (date(2028, 1, 31), 1, date(2028, 2, 29)),
        (date(2028, 2, 29), 12, date(2029, 2, 28)),
        (date(2028, 2, 29), -12, date(2027, 2, 28)),
        (date(2026, 12, 15), 1, date(2027, 1, 15)),
        (date(2026, 1, 15), -1, date(2025, 12, 15)),
        (date(2026, 11, 30), -11, date(2025, 12, 30)),
        (date(2026, 3, 31), -1, date(2026, 2, 28)),
    ],
)
def test_month_arithmetic_at_month_ends_year_ends_and_leap_years(start, months, result):
    assert rules.add_months(start, months) == result


def test_month_start():
    assert rules.month_start(date(2026, 11, 25)) == date(2026, 11, 1)


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("acme.com", "https://acme.com"),
        ("http://acme.com", "http://acme.com"),
        ("HTTPS://acme.com", "HTTPS://acme.com"),
        ("  ", None),
        (None, None),
    ],
)
def test_websites_get_https(typed, saved):
    assert rules.normalize_website(typed) == saved
