"""The dashboard's figures, against a small known data set and a fixed today (DASH-1 to DASH-8)."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from itertools import count

import pytest
from sqlalchemy import insert

from backend.app import clock, db
from backend.tests.conftest import TODAY

_ids = count(1)


@pytest.fixture
def add(engine):
    """Inserts rows directly, so created_at and close dates can be anything."""
    org_id = None

    def organization():
        nonlocal org_id
        if org_id is None:
            with engine.begin() as conn:
                org_id = conn.execute(
                    insert(db.organizations).values(
                        name="Acme", created_at=datetime(2025, 1, 1), updated_at=datetime(2025, 1, 1)
                    )
                ).inserted_primary_key[0]
        return org_id

    def deal(stage, value, close, created=date(2026, 1, 1), furthest=None, probability=None):
        usual = {"new": 5, "qualified": 20, "proposal": 40, "negotiation": 70, "won": 100, "lost": 0}
        when = datetime.combine(created, datetime.min.time())
        with engine.begin() as conn:
            return conn.execute(
                insert(db.deals).values(
                    name=f"Deal {next(_ids)}",
                    organization_id=organization(),
                    stage=stage,
                    furthest_stage=furthest or (stage if stage != "lost" else "new"),
                    value_cents=value * 100,
                    probability=usual[stage] if probability is None else probability,
                    close_date=close,
                    position=1.0,
                    created_at=when,
                    updated_at=when,
                )
            ).inserted_primary_key[0]

    def activity(occurred, follow_up=None, done=False, description=None):
        contact_id = None
        with engine.begin() as conn:
            contact_id = conn.execute(
                insert(db.contacts).values(name="Dana", status="lead", created_at=occurred, updated_at=occurred)
            ).inserted_primary_key[0]
            return conn.execute(
                insert(db.activities).values(
                    kind="call",
                    contact_id=contact_id,
                    description=description or f"Activity {next(_ids)}",
                    occurred_at=occurred,
                    follow_up_date=follow_up,
                    follow_up_done=done,
                    created_at=occurred,
                    updated_at=occurred,
                )
            ).inserted_primary_key[0]

    return type("Add", (), {"deal": staticmethod(deal), "activity": staticmethod(activity)})


def test_headline_figures_with_last_months_beside_them(client, add):
    add.deal("won", 10_000, date(2026, 11, 3))
    add.deal("won", 5_000, date(2026, 11, 20))
    add.deal("won", 7_000, date(2026, 10, 15))
    add.deal("lost", 50_000, date(2026, 11, 10))
    add.deal("new", 1_000, date(2027, 1, 1))
    add.deal("qualified", 2_000, date(2027, 1, 1))
    add.deal("proposal", 4_000, date(2027, 1, 1), probability=50)
    headline = client.get("/api/dashboard").json()["headline"]
    assert headline == {
        "revenue_this_month_cents": 1_500_000,
        "revenue_last_month_cents": 700_000,
        "deals_won_this_month": 2,
        "deals_won_last_month": 1,
        "open_pipeline_cents": 700_000,
        "open_deal_count": 3,
        "expected_cents": 5_000 + 40_000 + 200_000,
    }


def test_twelve_months_of_revenue_and_deals_won_including_this_one(client, add):
    add.deal("won", 3_000, date(2025, 12, 1))
    add.deal("won", 99_000, date(2025, 11, 30))
    add.deal("won", 7_000, date(2026, 10, 31))
    add.deal("won", 10_000, date(2026, 11, 25))
    add.deal("won", 11_000, date(2026, 11, 30))
    months = client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months] == [
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
        "2026-04-01",
        "2026-05-01",
        "2026-06-01",
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
        "2026-10-01",
        "2026-11-01",
    ]
    assert months[0] == {"month": "2025-12-01", "revenue_cents": 300_000, "deals_won": 1}
    assert months[1] == {"month": "2026-01-01", "revenue_cents": 0, "deals_won": 0}
    assert months[10] == {"month": "2026-10-01", "revenue_cents": 700_000, "deals_won": 1}
    assert months[11] == {"month": "2026-11-01", "revenue_cents": 2_100_000, "deals_won": 2}


def test_the_months_across_a_year_end(client, add):
    clock.freeze(date(2027, 1, 10))
    add.deal("won", 4_000, date(2026, 12, 20))
    add.deal("won", 6_000, date(2027, 1, 5))
    add.deal("won", 8_000, date(2026, 1, 31))
    dash = client.get("/api/dashboard").json()
    months = dash["months"]
    assert (months[0]["month"], months[-1]["month"]) == ("2026-02-01", "2027-01-01")
    assert months[-1]["revenue_cents"] == 600_000
    assert months[-2]["revenue_cents"] == 400_000
    assert sum(m["deals_won"] for m in months) == 2
    assert dash["headline"]["revenue_last_month_cents"] == 400_000


def test_value_and_expected_revenue_for_each_open_stage(client, add):
    add.deal("new", 1_000, date(2027, 1, 1))
    add.deal("new", 3_000, date(2027, 1, 1))
    add.deal("proposal", 4_000, date(2027, 1, 1), probability=50)
    add.deal("won", 9_000, date(2026, 11, 1))
    pipeline = client.get("/api/dashboard").json()["pipeline"]
    assert pipeline == [
        {"stage": "new", "count": 2, "value_cents": 400_000, "expected_cents": 20_000},
        {"stage": "qualified", "count": 0, "value_cents": 0, "expected_cents": 0},
        {"stage": "proposal", "count": 1, "value_cents": 400_000, "expected_cents": 200_000},
        {"stage": "negotiation", "count": 0, "value_cents": 0, "expected_cents": 0},
    ]


def test_the_funnel(client, add):
    far = date(2027, 1, 1)
    add.deal("won", 10_000, date(2026, 11, 1), created=date(2026, 6, 1), furthest="won")
    add.deal("lost", 20_000, date(2026, 11, 1), created=date(2026, 7, 1), furthest="proposal")
    add.deal("qualified", 30_000, far, created=date(2026, 8, 1), furthest="negotiation")
    add.deal("new", 40_000, far, created=date(2026, 9, 1))
    add.deal("lost", 50_000, date(2026, 11, 1), created=date(2026, 5, 1), furthest="won")
    add.deal("won", 5_000, date(2026, 11, 1), created=date(2026, 10, 1), furthest="won")  # skipped stages
    add.deal("won", 70_000, date(2026, 1, 1), created=date(2025, 10, 1), furthest="won")  # too old
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert [(s["stage"], s["count"], s["value_cents"]) for s in funnel] == [
        ("new", 6, 15_500_000),
        ("qualified", 5, 11_500_000),
        ("proposal", 5, 11_500_000),
        ("negotiation", 4, 9_500_000),
        ("won", 2, 1_500_000),
    ]
    assert [s["share_from_previous"] for s in funnel] == [None, 5 / 6, 1.0, 0.8, 0.5]


def test_follow_ups_overdue_first_then_by_date_within_7_days(client, add):
    when = datetime(2026, 11, 1, 10, 0)
    add.activity(when, follow_up=date(2026, 11, 24), description="Overdue, newer")
    add.activity(when, follow_up=date(2026, 11, 20), description="Overdue, older")
    add.activity(when, follow_up=TODAY, description="Today")
    add.activity(when, follow_up=date(2026, 12, 2), description="In 7 days")
    add.activity(when, follow_up=date(2026, 12, 3), description="In 8 days")
    add.activity(when, follow_up=date(2026, 11, 22), done=True, description="Done")
    add.activity(when, description="No follow-up")
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [(f["description"], f["follow_up_state"]) for f in follow_ups] == [
        ("Overdue, older", "overdue"),
        ("Overdue, newer", "overdue"),
        ("Today", "today"),
        ("In 7 days", "soon"),
    ]
    assert follow_ups[0]["contact_name"] == "Dana"


def test_the_10_newest_entries_of_any_kind(client, add, make):
    for i in range(12):
        add.activity(datetime(2026, 11, 10, 8 + i % 10, i), description=f"Old {i}")
    deal = make.deal(stage="new")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from New to Qualified"
    assert recent[0]["deal_name"] == deal["name"]
    times = [r["occurred_at"] for r in recent]
    assert times == sorted(times, reverse=True)


def test_winning_a_deal_or_logging_a_follow_up_changes_the_reply(client, make):
    deal = make.deal(stage="negotiation", value_cents=4_200_000)
    before = client.get("/api/dashboard").json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    contact = make.contact()
    make.activity(
        contact_id=contact["id"], description="Call back", follow_up_date=(TODAY + timedelta(days=1)).isoformat()
    )
    after = client.get("/api/dashboard").json()
    assert after["headline"]["revenue_this_month_cents"] == before["headline"]["revenue_this_month_cents"] + 4_200_000
    assert after["headline"]["deals_won_this_month"] == before["headline"]["deals_won_this_month"] + 1
    assert after["headline"]["open_deal_count"] == before["headline"]["open_deal_count"] - 1
    assert [f["description"] for f in after["follow_ups"]] == ["Call back"]
