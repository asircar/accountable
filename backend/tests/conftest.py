"""Shared test setup: a fresh database file for each test, a fixed today, a test
client and small helpers that make records through the API."""

from __future__ import annotations

from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from backend.app import clock, db

TODAY = date(2026, 11, 25)


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DATABASE", str(path))
    db.reset_engine()
    clock.freeze(TODAY)
    yield path
    clock.unfreeze()
    db.reset_engine()


@pytest.fixture
def engine(database):
    """An empty database with the tables made, so the app doesn't seed it."""
    eng = db.get_engine()
    db.create_tables(eng)
    return eng


@pytest.fixture
def client(engine):
    from backend.app.main import app

    with TestClient(app) as test_client:
        yield test_client


class Make:
    """Makes records through the API, failing the test if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client
        self._n = 0

    def _next(self) -> int:
        self._n += 1
        return self._n

    def _post(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, **fields: Any) -> dict[str, Any]:
        body = {"name": f"Org {self._next()}", **fields}
        return self._post("/api/organizations", body)

    def contact(self, **fields: Any) -> dict[str, Any]:
        body = {"name": f"Person {self._next()}", **fields}
        return self._post("/api/contacts", body)

    def deal(self, organization_id: int | None = None, **fields: Any) -> dict[str, Any]:
        if organization_id is None:
            organization_id = self.org()["id"]
        body = {
            "name": f"Deal {self._next()}",
            "organization_id": organization_id,
            "stage": "new",
            "value_cents": 1_000_000,
            "close_date": "2026-12-31",
            **fields,
        }
        return self._post("/api/deals", body)

    def activity(self, **fields: Any) -> dict[str, Any]:
        body = {"kind": "note", "description": f"Note {self._next()}", **fields}
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Make:
    return Make(client)
