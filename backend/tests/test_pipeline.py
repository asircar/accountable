"""The pipeline board (PIPE-1)."""

from __future__ import annotations

from datetime import timedelta

from backend.tests.conftest import TODAY


def test_every_open_deal_in_position_order(client, make):
    org = make.org(name="Acme")
    dana = make.contact(name="Dana", organization_id=org["id"])
    make.deal(name="Second", organization_id=org["id"], stage="new")
    make.deal(name="First", organization_id=org["id"], stage="new", main_contact_id=dana["id"])
    make.deal(name="Prop", organization_id=org["id"], stage="proposal")
    items = client.get("/api/pipeline").json()["items"]
    assert [(i["stage"], i["name"]) for i in items] == [("new", "First"), ("new", "Second"), ("proposal", "Prop")]
    first = items[0]
    assert (first["organization_name"], first["main_contact_name"]) == ("Acme", "Dana")


def test_won_and_lost_show_only_deals_closed_in_the_last_30_days(client, make):
    day_30 = (TODAY - timedelta(days=30)).isoformat()
    day_31 = (TODAY - timedelta(days=31)).isoformat()
    make.deal(name="Won 30 days ago", stage="won", close_date=day_30)
    make.deal(name="Won 31 days ago", stage="won", close_date=day_31)
    make.deal(name="Lost today", stage="lost", close_date=TODAY.isoformat())
    make.deal(name="Lost 31 days ago", stage="lost", close_date=day_31)
    make.deal(name="Old but open", stage="qualified", close_date=day_31)
    payload = client.get("/api/pipeline").json()
    names = {i["name"] for i in payload["items"]}
    assert names == {"Won 30 days ago", "Lost today", "Old but open"}
    assert payload["closed_since"] == day_30
    assert client.get("/api/deals").json()["total"] == 5


def test_cards_say_when_they_are_late(client, make):
    make.deal(name="Late", stage="proposal", close_date=(TODAY - timedelta(days=1)).isoformat())
    make.deal(name="On time", stage="proposal", close_date=TODAY.isoformat())
    late = {i["name"]: i["is_late"] for i in client.get("/api/pipeline").json()["items"]}
    assert late == {"Late": True, "On time": False}
