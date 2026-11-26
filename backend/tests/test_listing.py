"""Search, sort and paging, shared by every table (TAB-1 to TAB-3)."""

from __future__ import annotations


def names(response) -> list[str]:
    assert response.status_code == 200, response.text
    return [item["name"] for item in response.json()["items"]]


def test_search_finds_rows_containing_the_text_ignoring_case(client, make):
    make.org(name="Northgate Logistics")
    make.org(name="Southgate Foods")
    make.org(name="Brightwave")
    assert names(client.get("/api/organizations", params={"search": "GATE"})) == [
        "Northgate Logistics",
        "Southgate Foods",
    ]
    assert names(client.get("/api/organizations", params={"search": "  wave "})) == ["Brightwave"]


def test_percent_and_underscore_are_plain_text(client, make):
    make.org(name="100% Juice")
    make.org(name="1000 Juices")
    make.org(name="snake_case Labs")
    make.org(name="snakeXcase Labs")
    assert names(client.get("/api/organizations", params={"search": "0%"})) == ["100% Juice"]
    assert names(client.get("/api/organizations", params={"search": "e_c"})) == ["snake_case Labs"]


def test_sort_both_ways(client, make):
    make.org(name="beta", industry="Retail")
    make.org(name="Alpha", industry="Health")
    make.org(name="gamma")
    assert names(client.get("/api/organizations", params={"sort": "name"})) == ["Alpha", "beta", "gamma"]
    assert names(client.get("/api/organizations", params={"sort": "name", "dir": "desc"})) == ["gamma", "beta", "Alpha"]
    # Empty values go last both ways.
    assert names(client.get("/api/organizations", params={"sort": "industry"})) == ["Alpha", "beta", "gamma"]
    assert names(client.get("/api/organizations", params={"sort": "industry", "dir": "desc"})) == [
        "beta",
        "Alpha",
        "gamma",
    ]


def test_every_allowed_column_sorts(client, make):
    org = make.org(name="Acme")
    contact = make.contact(name="Dana", organization_id=org["id"], email="dana@acme.com")
    make.deal(organization_id=org["id"], main_contact_id=contact["id"])
    for path, columns in {
        "/api/organizations": ["name", "industry", "website", "contacts", "open_deals", "open_pipeline"],
        "/api/contacts": ["name", "status", "organization", "job_title", "email", "phone"],
        "/api/deals": ["name", "organization", "main_contact", "stage", "value", "probability", "close_date"],
    }.items():
        for column in columns:
            for direction in ("asc", "desc"):
                response = client.get(path, params={"sort": column, "dir": direction})
                assert response.status_code == 200, (path, column, response.text)
                assert response.json()["total"] >= 1


def test_an_unknown_column_is_refused(client):
    response = client.get("/api/organizations", params={"sort": "password"})
    assert response.status_code == 422
    assert "sort" in response.json()["errors"]


def test_pages_hold_25_rows_with_the_total(client, make):
    for i in range(1, 53):
        make.org(name=f"Company {i:02d}")
    first = client.get("/api/organizations").json()
    assert (len(first["items"]), first["total"], first["page"], first["page_size"]) == (25, 52, 1, 25)
    assert first["items"][0]["name"] == "Company 01"
    second = client.get("/api/organizations", params={"page": 2}).json()
    assert second["items"][0]["name"] == "Company 26"
    last = client.get("/api/organizations", params={"page": 3}).json()
    assert [i["name"] for i in last["items"]] == ["Company 51", "Company 52"]
    beyond = client.get("/api/organizations", params={"page": 9}).json()
    assert beyond["items"] == [] and beyond["total"] == 52


def test_search_and_paging_together(client, make):
    for i in range(30):
        make.org(name=f"Match {i:02d}")
    make.org(name="Other")
    page = client.get("/api/organizations", params={"search": "match", "page": 2}).json()
    assert page["total"] == 30
    assert len(page["items"]) == 5
