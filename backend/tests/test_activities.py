"""Activities, timelines and follow-ups (ACT-1 to ACT-6, concern 4)."""

from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import insert

from backend.app import db
from backend.tests.conftest import TODAY


def descriptions(client, path):
    return [e["description"] for e in client.get(path).json()["items"]]


def test_exactly_one_of_contact_and_deal(client, make):
    contact = make.contact()
    deal = make.deal()
    neither = client.post("/api/activities", json={"kind": "note", "description": "x"})
    both = client.post(
        "/api/activities",
        json={"kind": "note", "description": "x", "contact_id": contact["id"], "deal_id": deal["id"]},
    )
    for response in (neither, both):
        assert response.status_code == 422
        assert response.json()["errors"]["record"] == "Log the activity on one contact or one deal."


def test_a_description_is_required_and_the_time_defaults_to_now(client, make):
    contact = make.contact()
    response = client.post("/api/activities", json={"kind": "call", "contact_id": contact["id"], "description": " "})
    assert response.json()["errors"] == {"description": "Enter what happened or what needs doing."}
    entry = make.activity(kind="call", contact_id=contact["id"], description="Intro call")
    assert entry["occurred_at"] == f"{TODAY.isoformat()}T12:00:00"
    assert entry["kind"] == "call"


def test_kinds_are_note_call_or_email(client, make):
    contact = make.contact()
    for kind in ("note", "call", "email"):
        assert make.activity(kind=kind, contact_id=contact["id"])["kind"] == kind
    response = client.post(
        "/api/activities", json={"kind": "stage_change", "contact_id": contact["id"], "description": "x"}
    )
    assert response.status_code == 422


def test_activities_can_be_edited_and_deleted(client, make):
    contact = make.contact()
    entry = make.activity(contact_id=contact["id"], description="First draft", follow_up_date="2026-11-30")
    edited = client.patch(
        f"/api/activities/{entry['id']}",
        json={"description": "Final", "kind": "email", "occurred_at": "2026-11-20T09:30:00"},
    ).json()
    assert (edited["description"], edited["kind"], edited["occurred_at"]) == ("Final", "email", "2026-11-20T09:30:00")
    cleared = client.patch(f"/api/activities/{entry['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}/timeline").json()["items"] == []


def test_an_activity_stays_on_its_record(client, make):
    contact = make.contact()
    other = make.contact()
    entry = make.activity(contact_id=contact["id"])
    response = client.patch(f"/api/activities/{entry['id']}", json={"contact_id": other["id"]})
    assert response.status_code == 422


def test_stage_changes_cant_be_edited_or_deleted_by_hand(client, make):
    deal = make.deal(stage="new")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"][0]
    assert entry["kind"] == "stage_change"
    edit = client.patch(f"/api/activities/{entry['id']}", json={"description": "Hacked"})
    assert edit.status_code == 422
    assert edit.json()["errors"]["kind"] == "Stage changes are made by the app, so they can't be edited."
    remove = client.delete(f"/api/activities/{entry['id']}")
    assert remove.status_code == 422
    assert descriptions(client, f"/api/deals/{deal['id']}/timeline") == ["Moved from New to Qualified"]


def test_a_deals_timeline_has_its_activities_and_stage_changes_newest_first(client, make):
    deal = make.deal(stage="new")
    make.activity(deal_id=deal["id"], description="Older", occurred_at="2026-11-20T10:00:00")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    make.activity(deal_id=deal["id"], description="Planned", occurred_at="2026-11-22T10:00:00")
    assert descriptions(client, f"/api/deals/{deal['id']}/timeline") == [
        "Moved from New to Proposal",
        "Planned",
        "Older",
    ]


def test_a_contacts_timeline_includes_their_deals_entries_labelled(client, make):
    org = make.org()
    dana = make.contact(organization_id=org["id"])
    lee = make.contact(organization_id=org["id"])
    deal = make.deal(name="Northgate renewal", organization_id=org["id"], main_contact_id=dana["id"])
    make.activity(contact_id=dana["id"], description="Own note", occurred_at="2026-11-20T10:00:00")
    make.activity(deal_id=deal["id"], description="Deal note", occurred_at="2026-11-21T10:00:00")
    make.activity(contact_id=lee["id"], description="Lee's note", occurred_at="2026-11-22T10:00:00")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    entries = client.get(f"/api/contacts/{dana['id']}/timeline").json()["items"]
    assert [(e["description"], e["deal_name"]) for e in entries] == [
        ("Moved from New to Qualified", "Northgate renewal"),
        ("Deal note", "Northgate renewal"),
        ("Own note", None),
    ]


def test_a_deals_entries_follow_a_change_of_main_contact(client, make):
    org = make.org()
    dana = make.contact(organization_id=org["id"])
    lee = make.contact(organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], main_contact_id=dana["id"])
    make.activity(deal_id=deal["id"], description="Deal note")
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": lee["id"]})
    assert descriptions(client, f"/api/contacts/{dana['id']}/timeline") == []
    assert descriptions(client, f"/api/contacts/{lee['id']}/timeline") == ["Deal note"]


def test_timelines_come_50_at_a_time_with_no_gaps_or_repeats_when_times_are_equal(client, make, engine):
    contact = make.contact()
    same_time = datetime(2026, 11, 20, 9, 0)
    with engine.begin() as conn:
        conn.execute(
            insert(db.activities),
            [
                {
                    "kind": "note",
                    "contact_id": contact["id"],
                    "description": f"Entry {i:03d}",
                    "occurred_at": same_time if i % 2 else same_time - timedelta(minutes=i),
                    "follow_up_done": False,
                    "created_at": same_time,
                    "updated_at": same_time,
                }
                for i in range(120)
            ],
        )
    seen: list[tuple[str, int]] = []
    before = None
    pages = 0
    while True:
        params = {"before": before} if before else {}
        page = client.get(f"/api/contacts/{contact['id']}/timeline", params=params).json()
        pages += 1
        assert len(page["items"]) <= 50
        seen += [(e["occurred_at"], e["id"]) for e in page["items"]]
        before = page["next_before"]
        if before is None:
            break
    assert pages == 3
    ids = [ident for _, ident in seen]
    assert len(ids) == 120 and len(set(ids)) == 120
    assert seen == sorted(seen, reverse=True), "newest first, then by id"


def test_a_bad_timeline_cursor_is_refused(client, make):
    contact = make.contact()
    response = client.get(f"/api/contacts/{contact['id']}/timeline", params={"before": "yesterday"})
    assert response.status_code == 422


def test_follow_up_states_and_marking_done_and_not_done(client, make):
    contact = make.contact()
    overdue = make.activity(contact_id=contact["id"], follow_up_date="2026-11-24")
    today = make.activity(contact_id=contact["id"], follow_up_date=TODAY.isoformat())
    soon = make.activity(contact_id=contact["id"], follow_up_date="2026-12-02")
    later = make.activity(contact_id=contact["id"], follow_up_date="2026-12-03")
    none = make.activity(contact_id=contact["id"])
    assert [e["follow_up_state"] for e in (overdue, today, soon, later, none)] == [
        "overdue",
        "today",
        "soon",
        "later",
        None,
    ]
    done = client.patch(f"/api/activities/{overdue['id']}", json={"follow_up_done": True}).json()
    assert (done["follow_up_done"], done["follow_up_state"]) == (True, None)
    undone = client.patch(f"/api/activities/{overdue['id']}", json={"follow_up_done": False}).json()
    assert (undone["follow_up_done"], undone["follow_up_state"]) == (False, "overdue")


def test_activities_on_a_missing_record_are_refused(client):
    response = client.post("/api/activities", json={"kind": "note", "description": "x", "deal_id": 999})
    assert response.json()["errors"] == {"deal_id": "That deal doesn't exist."}
    assert client.patch("/api/activities/999", json={"description": "x"}).status_code == 404
