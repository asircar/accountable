"""The plain-English messages for a request that can't be read (spec 2.4)."""

from __future__ import annotations

import pytest


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("value_cents", "lots", "Enter a number."),
        ("close_date", "soon", "Enter a date."),
        ("stage", "maybe", "Choose one of the options."),
        ("name", 5, "Enter some text."),
    ],
)
def test_a_value_of_the_wrong_type_gets_a_message_on_its_field(client, field, value, message):
    response = client.post("/api/deals", json={field: value})
    assert response.status_code == 422
    assert response.json() == {"errors": {field: message}}


def test_a_time_that_cannot_be_read_asks_for_a_date(client):
    response = client.post("/api/activities", json={"occurred_at": "yesterday"})
    assert response.status_code == 422
    assert response.json() == {"errors": {"occurred_at": "Enter a date."}}


def test_a_missing_field_is_required(client, make):
    response = client.post(f"/api/deals/{make.deal()['id']}/move", json={})
    assert response.status_code == 422
    assert response.json() == {"errors": {"stage": "This is required."}}


def test_a_number_out_of_range_gets_a_general_message(client):
    response = client.get("/api/deals", params={"page": 0})
    assert response.status_code == 422
    assert response.json() == {"errors": {"page": "This doesn't look right."}}


def test_a_body_of_the_wrong_shape_gets_a_message_on_the_request(client):
    response = client.post("/api/deals", json=[])
    assert response.status_code == 422
    assert response.json() == {"errors": {"request": "This doesn't look right."}}
