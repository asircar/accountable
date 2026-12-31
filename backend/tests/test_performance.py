"""A guard that catches a slow query early: with the large data set, each reply the
screens need takes under 300 ms. GEN-7 itself is proven end to end."""

from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import db, seed

LIMIT_SECONDS = 0.3


@pytest.fixture
def large_client(engine):
    seed.load(engine, seed.LARGE)
    from backend.app.main import app

    with TestClient(app) as client:
        yield client


def test_every_screens_reply_is_quick_with_the_large_data_set(large_client, engine):
    with engine.connect() as conn:
        org_id = conn.scalar(
            select(db.deals.c.organization_id)
            .group_by(db.deals.c.organization_id)
            .order_by(func.count().desc())
            .limit(1)
        )
        contact_id = conn.scalar(
            select(db.activities.c.contact_id)
            .where(db.activities.c.contact_id.is_not(None))
            .group_by(db.activities.c.contact_id)
            .order_by(func.count().desc())
            .limit(1)
        )
        deal_id = conn.scalar(select(db.deals.c.id).limit(1))
    paths = [
        "/api/dashboard",
        "/api/pipeline",
        "/api/organizations",
        "/api/organizations?sort=open_pipeline&dir=desc",
        "/api/organizations?search=harbor",
        "/api/contacts",
        "/api/contacts?status=customer&sort=organization",
        "/api/contacts?search=chen&page=3",
        "/api/deals",
        "/api/deals?sort=main_contact&dir=desc&search=renewal",
        f"/api/organizations/{org_id}",
        f"/api/organizations/{org_id}/contacts",
        f"/api/organizations/{org_id}/deals",
        f"/api/contacts/{contact_id}",
        f"/api/contacts/{contact_id}/timeline",
        f"/api/contacts/{contact_id}/deals",
        f"/api/deals/{deal_id}",
        f"/api/deals/{deal_id}/timeline",
    ]
    slow = {}
    for path in paths:
        large_client.get(path)  # warm up
        start = time.perf_counter()
        response = large_client.get(path)
        took = time.perf_counter() - start
        assert response.status_code == 200, (path, response.text)
        if took > LIMIT_SECONDS:
            slow[path] = round(took * 1000)
    assert slow == {}, f"replies over {int(LIMIT_SECONDS * 1000)} ms: {slow}"
