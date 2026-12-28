"""Moving cards on the board: positions, renumbering and stage changes (PIPE-3, PIPE-6, spec 2.3)."""

from __future__ import annotations

from sqlalchemy import select

from backend.app import db
from backend.tests.conftest import TODAY


def column(client, stage):
    return [c["name"] for c in client.get("/api/pipeline").json()["items"] if c["stage"] == stage]


def positions(engine) -> dict[int, float]:
    with engine.connect() as conn:
        return dict(conn.execute(select(db.deals.c.id, db.deals.c.position)).all())


def move(client, deal, stage, after=None, before=None):
    body = {"stage": stage, "after_id": after["id"] if after else None, "before_id": before["id"] if before else None}
    return client.post(f"/api/deals/{deal['id']}/move", json=body)


def three_in_proposal(make):
    org = make.org()
    c = make.deal(name="C", organization_id=org["id"], stage="proposal")
    b = make.deal(name="B", organization_id=org["id"], stage="proposal")
    a = make.deal(name="A", organization_id=org["id"], stage="proposal")
    return org, a, b, c


def test_a_new_deal_goes_to_the_top_of_its_column(client, make):
    three_in_proposal(make)
    assert column(client, "proposal") == ["A", "B", "C"]


def test_a_card_goes_halfway_between_its_neighbours(client, make, engine):
    _, a, b, c = three_in_proposal(make)
    moved = move(client, c, "proposal", after=a, before=b).json()
    pos = positions(engine)
    assert moved["position"] == (pos[a["id"]] + pos[b["id"]]) / 2
    assert column(client, "proposal") == ["A", "C", "B"]


def test_a_card_can_go_to_the_top_or_the_bottom(client, make):
    _, a, b, c = three_in_proposal(make)
    move(client, a, "proposal", after=c)
    assert column(client, "proposal") == ["B", "C", "A"]
    move(client, c, "proposal", before=b)
    assert column(client, "proposal") == ["C", "B", "A"]


def test_only_the_moved_card_changes(client, make, engine):
    _, a, b, c = three_in_proposal(make)
    before = positions(engine)
    move(client, c, "proposal", after=a, before=b)
    after = positions(engine)
    assert {k for k in after if after[k] != before[k]} == {c["id"]}


def test_a_move_within_a_column_adds_no_timeline_entry(client, make):
    _, a, b, c = three_in_proposal(make)
    move(client, c, "proposal", after=a, before=b)
    assert client.get(f"/api/deals/{c['id']}/timeline").json()["items"] == []


def test_a_column_is_renumbered_after_100_drops_into_the_same_gap(client, make, engine):
    org = make.org()
    bottom = make.deal(name="Bottom", organization_id=org["id"], stage="new")
    top = make.deal(name="Top", organization_id=org["id"], stage="new")
    movers = [make.deal(name=f"M{i}", organization_id=org["id"], stage="qualified") for i in range(100)]
    below = bottom
    for mover in movers:
        # Each drop goes into the same, ever smaller, gap just under Top.
        response = move(client, mover, "new", after=top, before=below)
        assert response.status_code == 200, response.text
        below = mover
    names = column(client, "new")
    assert names[0] == "Top" and names[-1] == "Bottom"
    assert names[1:-1] == [f"M{i}" for i in range(99, -1, -1)]
    pos = list(positions(engine).values())
    assert len(set(pos)) == len(pos), "every card has its own position"


def test_a_move_to_another_column_applies_the_stage_rules(client, make):
    org = make.org()
    dana = make.contact(name="Dana Ortiz", organization_id=org["id"], status="qualified")
    deal = make.deal(
        name="Northgate renewal", organization_id=org["id"], main_contact_id=dana["id"], stage="negotiation"
    )
    moved = move(client, deal, "won").json()
    assert (moved["stage"], moved["probability"], moved["close_date"]) == ("won", 100, TODAY.isoformat())
    assert moved["furthest_stage"] == "won"
    assert moved["became_customer"] == {"id": dana["id"], "name": "Dana Ortiz"}
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert [e["description"] for e in entries] == ["Moved from Negotiation to Won"]
    back = move(client, deal, "proposal").json()
    assert (back["probability"], back["close_date"], back["became_customer"]) == (40, TODAY.isoformat(), None)


def test_a_move_is_allowed_for_a_deal_with_no_organization(client, make):
    org = make.org()
    deal = make.deal(organization_id=org["id"], stage="new")
    client.delete(f"/api/organizations/{org['id']}")
    response = move(client, deal, "qualified")
    assert response.status_code == 200
    assert response.json()["stage"] == "qualified"


def test_unknown_or_wrong_neighbours_are_refused(client, make):
    _, a, b, c = three_in_proposal(make)
    other = make.deal(stage="new")
    # Not in the column, missing, itself, and upside down.
    for after, before in [(other, None), (None, {"id": 999}), (c, None), (b, a)]:
        response = move(client, c, "proposal", after=after, before=before)
        assert response.status_code == 422, (after, before)
        assert "position" in response.json()["errors"]
    # Not next to each other: B is between A and C, so the board was out of date.
    stale = move(client, other, "proposal", after=a, before=c)
    assert stale.status_code == 422
    assert (
        stale.json()["errors"]["position"] == "The cards around the drop have moved. Refresh the board and try again."
    )
    assert move(client, other, "proposal", after=a).status_code == 422
    assert column(client, "proposal") == ["A", "B", "C"]


def test_moving_a_missing_deal_is_404(client):
    assert client.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404
