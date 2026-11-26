"""The database file, its tables and foreign keys, and seeding a new database (GEN-5)."""

from __future__ import annotations

from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, inspect, insert, select
from sqlalchemy.exc import IntegrityError

from backend.app import db


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_tables_are_created_on_start(database):
    from backend.app.main import app

    assert not database.exists()
    with TestClient(app):
        pass
    assert database.exists()
    names = set(inspect(db.get_engine()).get_table_names())
    assert {"organizations", "contacts", "deals", "activities"} <= names


def test_foreign_keys_are_on(engine):
    now = datetime(2026, 11, 25, 9, 0)
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                insert(db.contacts).values(
                    name="Nobody", status="lead", organization_id=999, created_at=now, updated_at=now
                )
            )


def test_an_activity_needs_exactly_one_of_contact_and_deal(engine):
    now = datetime(2026, 11, 25, 9, 0)
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                insert(db.activities).values(
                    kind="note", description="Orphan", occurred_at=now, created_at=now, updated_at=now
                )
            )


def test_a_new_database_gets_the_sample_data(database):
    from backend.app.main import app

    with TestClient(app):
        pass
    with db.get_engine().connect() as conn:
        assert conn.scalar(select(func.count()).select_from(db.organizations)) > 0
        assert conn.scalar(select(func.count()).select_from(db.deals)) > 0


def test_an_existing_database_is_left_as_it_is(engine):
    from backend.app.main import app

    now = datetime(2026, 11, 25, 9, 0)
    with engine.begin() as conn:
        conn.execute(insert(db.organizations).values(name="Only one", created_at=now, updated_at=now))
    with TestClient(app):
        pass
    with engine.connect() as conn:
        names = conn.scalars(select(db.organizations.c.name)).all()
    assert names == ["Only one"]


def test_every_route_commits_before_it_replies():
    """FastAPI ends a dependency with yield after the reply unless its scope is
    "function". A commit after the reply lets the next request read old data."""
    from fastapi.routing import APIRoute

    from backend.app.main import app

    def routes(items):
        for item in items:
            if isinstance(item, APIRoute):
                yield item
            elif hasattr(item, "original_router"):
                yield from routes(item.original_router.routes)

    def uses(dependant):
        for dep in dependant.dependencies:
            if dep.call is db.connection:
                yield dep
            yield from uses(dep)

    found = 0
    for route in routes(app.routes):
        for dep in uses(route.dependant):
            found += 1
            assert dep.scope == "function", f"{route.path} commits after replying"
    assert found >= 25
