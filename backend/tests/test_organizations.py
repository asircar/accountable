"""Organizations (ORG-1, ORG-2, ORGS-1)."""

from __future__ import annotations


def test_a_name_is_required(client):
    response = client.post("/api/organizations", json={"name": "  "})
    assert response.status_code == 422
    assert response.json()["errors"] == {"name": "Enter a name for the organization."}


def test_names_are_unique_ignoring_case(client, make):
    make.org(name="Northgate Logistics")
    response = client.post("/api/organizations", json={"name": "northgate logistics"})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "An organization called northgate logistics already exists."


def test_renaming_to_its_own_name_in_another_case_is_fine(client, make):
    org = make.org(name="Northgate")
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": "NorthGate"})
    assert response.status_code == 200
    assert response.json()["name"] == "NorthGate"


def test_renaming_to_another_organizations_name_is_refused(client, make):
    make.org(name="Northgate")
    other = make.org(name="Southgate")
    response = client.patch(f"/api/organizations/{other['id']}", json={"name": "NORTHGATE"})
    assert response.status_code == 422


def test_websites_get_https(client):
    response = client.post("/api/organizations", json={"name": "Acme", "website": "acme.com"})
    assert response.json()["website"] == "https://acme.com"


def test_fields_are_saved_and_edited(client):
    org = client.post(
        "/api/organizations",
        json={"name": "Acme", "industry": "Retail", "notes": "Met at the fair.\nSecond line."},
    ).json()
    assert org["industry"] == "Retail" and org["notes"] == "Met at the fair.\nSecond line."
    edited = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Logistics"}).json()
    assert edited["industry"] == "Logistics"
    assert edited["name"] == "Acme"
    assert client.get(f"/api/organizations/{org['id']}").json()["industry"] == "Logistics"


def test_table_counts_and_open_pipeline(client, make):
    org = make.org(name="Acme")
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"], stage="new", value_cents=1_000_000)
    make.deal(organization_id=org["id"], stage="proposal", value_cents=2_500_000)
    make.deal(organization_id=org["id"], stage="won", value_cents=9_900_000)
    row = client.get("/api/organizations").json()["items"][0]
    assert (row["contact_count"], row["open_deal_count"], row["open_pipeline_cents"]) == (2, 2, 3_500_000)


def test_page_totals_open_deals_and_won_revenue(client, make):
    org = make.org(name="Acme")
    make.deal(organization_id=org["id"], stage="new", value_cents=1_000_000)
    make.deal(organization_id=org["id"], stage="proposal", value_cents=2_500_000)
    make.deal(organization_id=org["id"], stage="won", value_cents=9_900_000)
    make.deal(organization_id=org["id"], stage="won", value_cents=100_000)
    make.deal(organization_id=org["id"], stage="lost", value_cents=5_000_000)
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert detail["open_pipeline_cents"] == 3_500_000
    assert detail["open_expected_cents"] == 1_000_000 * 5 // 100 + 2_500_000 * 40 // 100
    assert detail["won_revenue_cents"] == 10_000_000
    assert detail["won_deal_count"] == 2
    assert detail["deal_count"] == 5


def test_the_counts_the_delete_question_needs(client, make):
    org = make.org()
    make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"])
    make.deal(organization_id=org["id"])
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert (detail["contact_count"], detail["deal_count"]) == (1, 2)


def test_its_contacts_and_deals_tables(client, make):
    org = make.org()
    other = make.org()
    make.contact(name="Ana", organization_id=org["id"])
    make.contact(name="Ben", organization_id=other["id"])
    make.deal(name="Mine", organization_id=org["id"])
    make.deal(name="Theirs", organization_id=other["id"])
    contacts = client.get(f"/api/organizations/{org['id']}/contacts").json()
    deals = client.get(f"/api/organizations/{org['id']}/deals").json()
    assert [c["name"] for c in contacts["items"]] == ["Ana"]
    assert [d["name"] for d in deals["items"]] == ["Mine"]


def test_a_missing_organization_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999/contacts").status_code == 404


def test_a_website_that_isnt_a_web_address_is_refused(client):
    for bad in ["javascript:alert(1)", "not a site", "acme", "https://", "acme..", "ftp://acme.com"]:
        response = client.post("/api/organizations", json={"name": "Acme", "website": bad})
        assert response.status_code == 422, bad
        assert response.json()["errors"]["website"] == "Enter a web address like example.com."
    ok = client.post("/api/organizations", json={"name": "Acme", "website": "www.acme.com/about"})
    assert ok.status_code == 201
