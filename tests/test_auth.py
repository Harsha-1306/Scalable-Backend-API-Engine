def test_register_and_login(client):
    r = client.post("/api/auth/register", json={
        "email": "ada@lovelace.io", "full_name": "Ada", "password": "secret123"
    })
    assert r.status_code == 201
    assert r.json()["email"] == "ada@lovelace.io"

    r = client.post("/api/auth/login", json={"email": "ada@lovelace.io", "password": "secret123"})
    assert r.status_code == 200
    assert "access_token" in r.json()


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_duplicate_email(client):
    payload = {"email": "dup@x.io", "full_name": "Dup", "password": "secret123"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409
