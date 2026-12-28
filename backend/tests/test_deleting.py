"""Deleting, and what happens to linked records (DEL-1 to DEL-5)."""

from __future__ import annotations

import pytest
from sqlalchemy import func, select

from backend.app import db
from backend.app.routers import contacts as contacts_router
from backend.app.routers import deals as deals_router
from backend.app.routers import organizations as organizations_router


def counts(engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {
            table.name: conn.scalar(select(func.count()).select_from(table))
            for table in (db.organizations, db.contacts, db.deals, db.activities)
        }


@pytest.fixture
def world(make, client):
    """Two organizations with contacts, deals and activities on each."""
    acme = make.org(name="Acme")
    other = make.org(name="Other")
    dana = make.contact(name="Dana", organization_id=acme["id"])
    lee = make.contact(name="Lee", organization_id=acme["id"])
    sam = make.contact(name="Sam", organization_id=other["id"])
    big = make.deal(name="Big", organization_id=acme["id"], main_contact_id=dana["id"], stage="new")
    small = make.deal(name="Small", organization_id=acme["id"], main_contact_id=lee["id"])
    theirs = make.deal(name="Theirs", organization_id=other["id"], main_contact_id=sam["id"])
    client.patch(f"/api/deals/{big['id']}", json={"stage": "proposal"})
    make.activity(contact_id=dana["id"], description="Dana note")
    make.activity(contact_id=dana["id"], description="Dana call", kind="call")
    make.activity(contact_id=lee["id"], description="Lee note")
    make.activity(deal_id=big["id"], description="Big note")
    make.activity(deal_id=theirs["id"], description="Theirs note")
    return {
        "acme": acme,
        "other": other,
        "dana": dana,
        "lee": lee,
        "sam": sam,
        "big": big,
        "small": small,
        "theirs": theirs,
    }


def test_the_delete_counts(client, world):
    acme = client.get(f"/api/organizations/{world['acme']['id']}").json()
    assert (acme["contact_count"], acme["deal_count"]) == (2, 2)
    dana = client.get(f"/api/contacts/{world['dana']['id']}").json()
    assert (dana["activity_count"], dana["deal_count"]) == (2, 1)
    big = client.get(f"/api/deals/{world['big']['id']}").json()
    assert big["activity_count"] == 2


def test_deleting_an_organization_keeps_its_contacts_and_deals_unlinked(client, engine, world):
    before = counts(engine)
    assert client.delete(f"/api/organizations/{world['acme']['id']}").status_code == 204
    assert counts(engine) == {**before, "organizations": before["organizations"] - 1}
    dana = client.get(f"/api/contacts/{world['dana']['id']}").json()
    assert dana["organization_id"] is None
    big = client.get(f"/api/deals/{world['big']['id']}").json()
    assert (big["organization_id"], big["organization_name"]) == (None, None)
    assert big["main_contact_id"] == world["dana"]["id"]
    assert client.get(f"/api/organizations/{world['acme']['id']}").status_code == 404
    assert client.get(f"/api/contacts/{world['sam']['id']}").json()["organization_id"] == world["other"]["id"]


def test_deleting_a_contact_removes_their_activities_and_keeps_their_deals(client, engine, world):
    before = counts(engine)
    assert client.delete(f"/api/contacts/{world['dana']['id']}").status_code == 204
    after = counts(engine)
    assert after == {**before, "contacts": before["contacts"] - 1, "activities": before["activities"] - 2}
    big = client.get(f"/api/deals/{world['big']['id']}").json()
    assert big["main_contact_id"] is None
    timeline = client.get(f"/api/deals/{world['big']['id']}/timeline").json()["items"]
    assert [e["description"] for e in timeline] == ["Big note", "Moved from New to Proposal"]


def test_deleting_a_deal_removes_its_activities_and_stage_changes(client, engine, world):
    before = counts(engine)
    assert client.delete(f"/api/deals/{world['big']['id']}").status_code == 204
    after = counts(engine)
    assert after == {**before, "deals": before["deals"] - 1, "activities": before["activities"] - 2}
    dana = client.get(f"/api/contacts/{world['dana']['id']}").json()
    assert dana["activity_count"] == 2
    assert client.get(f"/api/organizations/{world['acme']['id']}").json()["deal_count"] == 1


def test_nothing_else_is_ever_deleted(client, engine, world):
    """Each delete changes only its own table's count, apart from its own activities."""
    before = counts(engine)
    client.delete(f"/api/organizations/{world['other']['id']}")
    assert counts(engine) == {**before, "organizations": before["organizations"] - 1}
    client.delete(f"/api/contacts/{world['sam']['id']}")
    assert counts(engine)["deals"] == before["deals"]


@pytest.mark.parametrize(
    ("module", "path_key", "path"),
    [
        (organizations_router, "acme", "/api/organizations/{}"),
        (contacts_router, "dana", "/api/contacts/{}"),
        (deals_router, "big", "/api/deals/{}"),
    ],
)
def test_a_delete_that_fails_halfway_leaves_nothing_changed(client, engine, world, monkeypatch, module, path_key, path):
    before = counts(engine)

    def fail(*_args, **_kwargs):
        raise RuntimeError("disk full")

    monkeypatch.setattr(module, "delete_row", fail)
    with pytest.raises(RuntimeError):
        client.delete(path.format(world[path_key]["id"]))
    assert counts(engine) == before
    assert client.get(f"/api/contacts/{world['dana']['id']}").json()["organization_id"] == world["acme"]["id"]
    assert client.get(f"/api/deals/{world['big']['id']}").json()["main_contact_id"] == world["dana"]["id"]
