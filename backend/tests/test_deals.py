"""Deals and the rules for changing stage (DEAL-1 to DEAL-11, concerns 3, 9 and 10)."""

from __future__ import annotations

from datetime import date

from backend.app import clock
from backend.tests.conftest import TODAY


def stage_changes(client, deal_id):
    entries = client.get(f"/api/deals/{deal_id}/timeline").json()["items"]
    return [e["description"] for e in entries if e["kind"] == "stage_change"]


def test_required_fields_and_their_messages(client):
    response = client.post("/api/deals", json={"name": " "})
    assert response.status_code == 422
    assert response.json()["errors"] == {
        "name": "Enter a name for the deal.",
        "organization_id": "Choose an organization.",
        "stage": "Choose a stage.",
        "value_cents": "Enter a value of $0 or more.",
        "close_date": "Choose a close date.",
    }


def test_value_must_be_zero_or_more_and_probability_0_to_100(client, make):
    org = make.org()
    base = {"name": "D", "organization_id": org["id"], "stage": "new", "close_date": "2026-12-01"}
    assert client.post("/api/deals", json={**base, "value_cents": -1}).status_code == 422
    assert client.post("/api/deals", json={**base, "value_cents": 0}).status_code == 201
    response = client.post("/api/deals", json={**base, "value_cents": 100, "probability": 101})
    assert response.json()["errors"]["probability"] == "Enter a probability from 0 to 100%."


def test_the_main_contact_must_work_at_the_organization(client, make):
    acme = make.org(name="Acme")
    other = make.org(name="Other")
    dana = make.contact(name="Dana", organization_id=other["id"])
    lee = make.contact(name="Lee")
    for contact in (dana, lee):
        response = client.post(
            "/api/deals",
            json={
                "name": "D",
                "organization_id": acme["id"],
                "main_contact_id": contact["id"],
                "stage": "new",
                "value_cents": 100,
                "close_date": "2026-12-01",
            },
        )
        assert response.status_code == 422
        assert response.json()["errors"]["main_contact_id"] == "Choose a main contact who works at Acme, or none."


def test_a_new_deal_takes_its_stages_usual_probability(client, make):
    for stage, probability in {"new": 5, "qualified": 20, "proposal": 40, "negotiation": 70}.items():
        assert make.deal(stage=stage)["probability"] == probability


def test_a_new_stage_sets_its_usual_probability(client, make):
    deal = make.deal(stage="qualified")
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert moved["probability"] == 70


def test_a_probability_set_by_hand_stays_until_the_stage_changes(client, make):
    deal = make.deal(stage="proposal")
    hand = client.patch(f"/api/deals/{deal['id']}", json={"probability": 55}).json()
    assert hand["probability"] == 55
    renamed = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "probability": 55}).json()
    assert renamed["probability"] == 55
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert moved["probability"] == 70


def test_a_probability_set_by_hand_in_the_same_save_wins(client, make):
    deal = make.deal(stage="proposal")
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation", "probability": 85}).json()
    assert moved["probability"] == 85


def test_won_is_always_100_and_lost_always_0(client, make):
    deal = make.deal(stage="proposal")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "probability": 30}).json()
    assert won["probability"] == 100
    still = client.patch(f"/api/deals/{deal['id']}", json={"probability": 30}).json()
    assert still["probability"] == 100
    lost = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()
    assert lost["probability"] == 0
    assert make.deal(stage="won", probability=20)["probability"] == 100


def test_the_close_date_becomes_today_on_won_or_lost_and_can_be_edited_after(client, make):
    deal = make.deal(stage="proposal", close_date="2027-02-01")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["close_date"] == TODAY.isoformat()
    edited = client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-11-20"}).json()
    assert edited["close_date"] == "2026-11-20"
    other = make.deal(stage="negotiation", close_date="2027-02-01")
    lost = client.patch(f"/api/deals/{other['id']}", json={"stage": "lost"}).json()
    assert lost["close_date"] == TODAY.isoformat()


def test_a_close_date_set_by_hand_in_the_same_save_as_winning_is_kept(client, make):
    deal = make.deal(stage="proposal", close_date="2027-02-01")
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2026-11-10"}).json()
    assert won["close_date"] == "2026-11-10"


def test_a_reopened_deal_keeps_its_close_date(client, make):
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"})
    clock.freeze(date(2026, 12, 10))
    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"}).json()
    assert reopened["close_date"] == TODAY.isoformat()
    assert reopened["probability"] == 20
    assert reopened["is_late"] is True


def test_winning_makes_the_main_contact_a_customer_and_never_back(client, make):
    org = make.org()
    dana = make.contact(name="Dana Ortiz", organization_id=org["id"], status="qualified")
    deal = make.deal(name="Northgate renewal", organization_id=org["id"], main_contact_id=dana["id"])
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert won["became_customer"] == {"id": dana["id"], "name": "Dana Ortiz"}
    assert client.get(f"/api/contacts/{dana['id']}").json()["status"] == "customer"

    lost = client.patch(f"/api/deals/{deal['id']}", json={"stage": "lost"}).json()
    assert lost["became_customer"] is None
    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert reopened["became_customer"] is None
    assert client.get(f"/api/contacts/{dana['id']}").json()["status"] == "customer"

    again = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}).json()
    assert again["became_customer"] is None


def test_a_deal_created_as_won_makes_its_contact_a_customer(client, make):
    org = make.org()
    lee = make.contact(name="Lee", organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], main_contact_id=lee["id"], stage="won")
    assert deal["became_customer"] == {"id": lee["id"], "name": "Lee"}


def test_one_stage_change_entry_for_each_change_and_none_for_other_edits(client, make):
    deal = make.deal(stage="new")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value_cents": 5})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    assert stage_changes(client, deal["id"]) == [
        "Moved from Qualified to Proposal",
        "Moved from New to Qualified",
    ]


def test_late_deals(client, make):
    late = make.deal(stage="proposal", close_date="2026-11-24")
    today = make.deal(stage="proposal", close_date=TODAY.isoformat())
    won = make.deal(stage="won", close_date="2026-11-01")
    assert client.get(f"/api/deals/{late['id']}").json()["is_late"] is True
    assert client.get(f"/api/deals/{today['id']}").json()["is_late"] is False
    assert client.get(f"/api/deals/{won['id']}").json()["is_late"] is False
    rows = {d["id"]: d["is_late"] for d in client.get("/api/deals").json()["items"]}
    assert rows == {late["id"]: True, today["id"]: False, won["id"]: False}


def test_expected_revenue(client, make):
    assert make.deal(stage="proposal", value_cents=2_500_000)["expected_cents"] == 1_000_000
    assert make.deal(stage="won", value_cents=2_500_000)["expected_cents"] == 0


def test_a_deal_with_no_organization_cant_be_saved_until_it_has_one(client, make):
    org = make.org(name="Gone")
    deal = make.deal(organization_id=org["id"])
    client.delete(f"/api/organizations/{org['id']}")
    shown = client.get(f"/api/deals/{deal['id']}").json()
    assert shown["organization_id"] is None and shown["organization_name"] is None
    response = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Choose an organization."}
    new_org = make.org(name="New home")
    saved = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "organization_id": new_org["id"]})
    assert saved.status_code == 200
    assert saved.json()["organization_name"] == "New home"


def test_the_furthest_stage_only_goes_up_and_lost_never_counts(client, make):
    deal = make.deal(stage="new")
    assert deal["furthest_stage"] == "new"
    for stage, furthest in [
        ("proposal", "proposal"),
        ("qualified", "proposal"),
        ("lost", "proposal"),
        ("negotiation", "negotiation"),
        ("won", "won"),
        ("new", "won"),
    ]:
        assert client.patch(f"/api/deals/{deal['id']}", json={"stage": stage}).json()["furthest_stage"] == furthest


def test_a_main_contact_who_has_moved_is_flagged_and_saving_asks_for_a_valid_one(client, make):
    acme = make.org(name="Acme")
    other = make.org(name="Other")
    dana = make.contact(organization_id=acme["id"])
    deal = make.deal(organization_id=acme["id"], main_contact_id=dana["id"])
    assert deal["main_contact_mismatch"] is False
    client.patch(f"/api/contacts/{dana['id']}", json={"organization_id": other["id"]})
    shown = client.get(f"/api/deals/{deal['id']}").json()
    assert shown["main_contact_mismatch"] is True
    assert shown["main_contact_id"] == dana["id"]
    response = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"})
    assert response.json()["errors"] == {"main_contact_id": "Choose a main contact who works at Acme, or none."}
    cleared = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "main_contact_id": None}).json()
    assert cleared["main_contact_mismatch"] is False


def test_changing_stage_puts_the_deal_at_the_top_of_its_new_column(client, make):
    first = make.deal(stage="proposal")
    second = make.deal(stage="proposal")
    mover = make.deal(stage="new")
    moved = client.patch(f"/api/deals/{mover['id']}", json={"stage": "proposal"}).json()
    assert moved["position"] < second["position"] < first["position"]


def test_a_missing_deal_is_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.patch("/api/deals/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/deals/999").status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404


def test_a_null_probability_or_a_huge_value_is_refused_not_a_server_error(client, make):
    deal = make.deal()
    response = client.patch(f"/api/deals/{deal['id']}", json={"probability": None})
    assert response.status_code == 422
    assert response.json()["errors"] == {"probability": "Enter a probability from 0 to 100%."}
    response = client.patch(f"/api/deals/{deal['id']}", json={"value_cents": 10**20})
    assert response.status_code == 422
    assert "value_cents" in response.json()["errors"]


def test_a_probability_equal_to_the_saved_one_is_still_set_by_hand_on_a_stage_change(client, make):
    deal = make.deal(stage="new")
    saved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified", "probability": 5}).json()
    assert saved["probability"] == 5
