"""Locust load profile.

Run locally:
    locust -f benchmarks/locustfile.py --host http://localhost:8000
"""
import random
from locust import HttpUser, task, between


class ApiUser(HttpUser):
    wait_time = between(0.05, 0.4)
    token = None

    def on_start(self):
        email = f"bench{random.randint(1, 10**9)}@perf.io"
        self.client.post("/api/auth/register", json={
            "email": email, "full_name": "bench", "password": "secret123"
        })
        r = self.client.post("/api/auth/login", json={"email": email, "password": "secret123"})
        self.token = r.json().get("access_token")
        self.headers = {"Authorization": f"Bearer {self.token}"}

    @task(3)
    def list_items(self):
        self.client.get("/api/items/?page=1&page_size=20", headers=self.headers)

    @task(2)
    def create_and_get(self):
        r = self.client.post("/api/items/", json={"title": "load", "price": 1.0}, headers=self.headers)
        if r.status_code == 201:
            self.client.get(f"/api/items/{r.json()['id']}", headers=self.headers)

    @task(1)
    def health(self):
        self.client.get("/api/health")
