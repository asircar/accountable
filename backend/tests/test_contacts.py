"""Contacts (CON-1 to CON-3, CONS-1, CONS-2)."""

from __future__ import annotations


def test_a_name_is_required(client):
    response = client.post("/api/contacts", json={"email": "x@example.com"})
    assert response.status_code == 422
    assert response.json()["errors"] == {"name": "Enter the contact's name."}


def test_an_email_must_look_like_one(client):
    for bad in ("dana", "dana@", "dana@acme", "da na@acme.com"):
        response = client.post("/api/contacts", json={"name": "Dana", "email": bad})
        assert response.status_code == 422, bad
        assert response.json()["errors"]["email"] == "Enter an email address like name@example.com."
    assert client.post("/api/contacts", json={"name": "Dana", "email": "dana@acme.com"}).status_code == 201


def test_a_new_contact_starts_as_a_lead_with_no_organization(client):
    contact = client.post("/api/contacts", json={"name": "Dana"}).json()
    assert contact["status"] == "lead"
    assert contact["organization_id"] is None
    assert contact["organization_name"] is None


def test_an_unknown_status_or_organization_is_refused(client):
    assert client.post("/api/contacts", json={"name": "Dana", "status": "vip"}).status_code == 422
    response = client.post("/api/contacts", json={"name": "Dana", "organization_id": 999})
    assert response.json()["errors"]["organization_id"] == "That organization doesn't exist."


def test_fields_are_saved_and_edited(client, make):
    org = make.org(name="Acme")
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Dana Ortiz",
            "email": "dana@acme.com",
            "phone": "+1 415 555 0100",
            "job_title": "Head of Operations",
            "organization_id": org["id"],
            "status": "qualified",
        },
    ).json()
    assert contact["organization_name"] == "Acme"
    edited = client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer", "organization_id": None}).json()
    assert edited["status"] == "customer"
    assert edited["organization_id"] is None
    assert edited["email"] == "dana@acme.com"


def test_the_status_filter(client, make):
    make.contact(name="Lee", status="lead")
    make.contact(name="Quinn", status="qualified")
    make.contact(name="Cass", status="customer")
    make.contact(name="Lou", status="lead")
    leads = client.get("/api/contacts", params={"status": "lead"}).json()
    assert [c["name"] for c in leads["items"]] == ["Lee", "Lou"]
    assert client.get("/api/contacts").json()["total"] == 4


def test_the_organization_filter(client, make):
    org = make.org()
    make.contact(name="Inside", organization_id=org["id"])
    make.contact(name="Outside")
    response = client.get("/api/contacts", params={"organization_id": org["id"]}).json()
    assert [c["name"] for c in response["items"]] == ["Inside"]


def test_search_covers_name_email_phone_job_title_and_organization(client, make):
    org = make.org(name="Brightwave")
    make.contact(name="Ana", email="ana@zeta.io")
    make.contact(name="Ben", phone="+1 212 555 0199")
    make.contact(name="Cy", job_title="Procurement lead")
    make.contact(name="Di", organization_id=org["id"])

    def found(term):
        return [c["name"] for c in client.get("/api/contacts", params={"search": term}).json()["items"]]

    assert found("zeta") == ["Ana"]
    assert found("0199") == ["Ben"]
    assert found("procure") == ["Cy"]
    assert found("bright") == ["Di"]


def test_the_deals_they_are_the_main_contact_for(client, make):
    org = make.org()
    dana = make.contact(name="Dana", organization_id=org["id"])
    make.deal(name="Hers", organization_id=org["id"], main_contact_id=dana["id"])
    make.deal(name="Nobody's", organization_id=org["id"])
    deals = client.get(f"/api/contacts/{dana['id']}/deals").json()
    assert [d["name"] for d in deals["items"]] == ["Hers"]
    assert client.get(f"/api/contacts/{dana['id']}").json()["deal_count"] == 1


def test_the_counts_the_delete_question_needs(client, make):
    org = make.org()
    dana = make.contact(organization_id=org["id"])
    make.deal(organization_id=org["id"], main_contact_id=dana["id"])
    make.activity(contact_id=dana["id"])
    make.activity(contact_id=dana["id"])
    detail = client.get(f"/api/contacts/{dana['id']}").json()
    assert (detail["deal_count"], detail["activity_count"]) == (1, 2)


def test_a_missing_contact_is_404(client):
    assert client.get("/api/contacts/999").status_code == 404
    assert client.get("/api/contacts/999/deals").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
