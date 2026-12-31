"""The sample data (SEED-1 to SEED-5, GEN-6)."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, timedelta

import pytest
from sqlalchemy import insert, select

from backend.app import clock, db, seed
from backend.app.rules import OPEN_STAGES, USUAL_PROBABILITY, furthest_stage
from backend.tests.conftest import TODAY


def snapshot(engine) -> dict[str, list[dict]]:
    with engine.connect() as conn:
        return {
            table.name: [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]
            for table in (db.organizations, db.contacts, db.deals, db.activities)
        }


@pytest.fixture(scope="module")
def sample(tmp_path_factory):
    """The sample data, loaded once for the checks below."""
    import os

    path = tmp_path_factory.mktemp("seed") / "sample.db"
    old = os.environ.get("ACCOUNTABLE_DATABASE")
    os.environ["ACCOUNTABLE_DATABASE"] = str(path)
    db.reset_engine()
    clock.freeze(TODAY)
    seed.load_sample_data()
    data = snapshot(db.get_engine())
    db.reset_engine()
    if old is None:
        os.environ.pop("ACCOUNTABLE_DATABASE", None)
    else:
        os.environ["ACCOUNTABLE_DATABASE"] = old
    return data


def test_counts_close_to_seed_1(sample):
    assert len(sample["organizations"]) == 40
    assert 140 <= len(sample["contacts"]) <= 190
    assert len(sample["deals"]) == 120
    assert 600 <= len(sample["activities"]) <= 800
    assert len({o["industry"] for o in sample["organizations"]}) == 8


def test_every_stage_and_status_and_about_10_leads_with_no_organization(sample):
    assert set(Counter(d["stage"] for d in sample["deals"])) == {
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    }
    assert set(Counter(c["status"] for c in sample["contacts"])) == {"lead", "qualified", "customer"}
    no_org = [c for c in sample["contacts"] if c["organization_id"] is None]
    assert 8 <= len(no_org) <= 12
    assert {c["status"] for c in no_org} == {"lead"}


def test_deal_values_closed_deals_and_late_deals(sample):
    deals = sample["deals"]
    assert all(500_000 <= d["value_cents"] <= 15_000_000 for d in deals)
    recent = TODAY - timedelta(days=30)
    assert any(d["stage"] == "won" and d["close_date"] >= recent for d in deals)
    assert any(d["stage"] == "lost" and d["close_date"] >= recent for d in deals)
    assert any(d["stage"] in OPEN_STAGES and d["close_date"] > TODAY + timedelta(days=30) for d in deals)
    late = [d for d in deals if d["stage"] in OPEN_STAGES and d["close_date"] < TODAY]
    assert 2 <= len(late) <= 6
    won_months = {(d["close_date"].year, d["close_date"].month) for d in deals if d["stage"] == "won"}
    assert len(won_months) == 12


def test_follow_ups_due_soon_overdue_and_done(sample):
    acts = sample["activities"]
    open_ = [a for a in acts if a["follow_up_date"] and not a["follow_up_done"]]
    soon = [a for a in open_ if TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7)]
    overdue = [a for a in open_ if a["follow_up_date"] < TODAY]
    assert 6 <= len(soon) <= 10
    assert 3 <= len(overdue) <= 7
    assert sum(1 for a in acts if a["follow_up_done"]) >= 10
    assert {a["kind"] for a in acts} == {"note", "call", "email", "stage_change"}


def test_the_data_follows_the_apps_rules(sample):
    contacts = {c["id"]: c for c in sample["contacts"]}
    changes = defaultdict(list)
    for a in sample["activities"]:
        if a["kind"] == "stage_change":
            changes[a["deal_id"]].append(a)
        assert a["occurred_at"] <= clock.now(), "nothing happens in the future"
        assert (a["contact_id"] is None) != (a["deal_id"] is None)
    for deal in sample["deals"]:
        history = sorted(changes[deal["id"]], key=lambda a: (a["occurred_at"], a["id"]))
        # The stage changes lead from New to the deal's stage, one step after another.
        stage, reached = "new", "new"
        for entry in history:
            assert entry["from_stage"] == stage, deal["name"]
            stage = entry["to_stage"]
            reached = furthest_stage(reached, stage)
            assert entry["occurred_at"] >= deal["created_at"]
        assert stage == deal["stage"], deal["name"]
        assert reached == deal["furthest_stage"], deal["name"]
        # Moving to Won or Lost set the close date that day.
        if deal["stage"] in ("won", "lost"):
            assert history[-1]["occurred_at"].date() == deal["close_date"]
        # Won is 100%, Lost 0%, New its usual 5%.
        if deal["stage"] in ("won", "lost", "new"):
            assert deal["probability"] == USUAL_PROBABILITY[deal["stage"]]
        if deal["main_contact_id"] is not None:
            contact = contacts[deal["main_contact_id"]]
            assert contact["organization_id"] == deal["organization_id"], (
                "main contacts work at the deal's organization"
            )
            if deal["stage"] == "won":
                assert contact["status"] == "customer"


def test_won_deals_this_month_even_on_the_first(engine):
    clock.freeze(date(2026, 12, 1))
    seed.load_sample_data(engine)
    deals = snapshot(engine)["deals"]
    assert sum(1 for d in deals if d["stage"] == "won" and d["close_date"] == date(2026, 12, 1)) >= 3


def test_seeding_twice_gives_the_same_data(engine):
    seed.load_sample_data(engine)
    first = snapshot(engine)
    seed.load_sample_data(engine)
    assert snapshot(engine) == first


def test_seeding_empties_the_tables_first(engine):
    with engine.begin() as conn:
        conn.execute(insert(db.organizations).values(name="Mine", created_at=clock.now(), updated_at=clock.now()))
    seed.load_sample_data(engine)
    names = [o["name"] for o in snapshot(engine)["organizations"]]
    assert "Mine" not in names
    assert len(names) == 40


def test_the_large_data_set(engine):
    seed.load(engine, seed.LARGE)
    data = snapshot(engine)
    assert len(data["organizations"]) == 600
    assert 4_800 <= len(data["contacts"]) <= 5_200
    assert len(data["deals"]) == 2_000
    assert 19_000 <= len(data["activities"]) <= 21_000
    assert sum(1 for d in data["deals"] if d["stage"] in OPEN_STAGES) == 500
