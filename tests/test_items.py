def test_items_crud(client, auth_token):
    h = {"Authorization": f"Bearer {auth_token}"}
    r = client.post("/api/items/", json={"title": "Widget", "price": 9.99}, headers=h)
    assert r.status_code == 201
    item_id = r.json()["id"]

    r = client.get(f"/api/items/{item_id}", headers=h)
    assert r.status_code == 200
    assert r.json()["title"] == "Widget"

    r = client.patch(f"/api/items/{item_id}", json={"price": 19.99}, headers=h)
    assert r.status_code == 200
    assert r.json()["price"] == 19.99

    r = client.get("/api/items/", headers=h)
    assert r.status_code == 200
    assert r.json()["total"] >= 1

    r = client.delete(f"/api/items/{item_id}", headers=h)
    assert r.status_code == 204
