# Project 2 — Scalable Backend API Engine

**Tech stack:** Python · FastAPI · PostgreSQL · Docker · GitHub Actions · Kubernetes · React (demo UI)

A production-grade FastAPI platform engineered for horizontal scaling on Kubernetes, with
structured JSON logging, env-driven configuration, Alembic migrations, Prometheus metrics, a full
GitHub Actions CI/CD pipeline (lint → test → build → push → deploy), and Locust benchmarks
for data-driven latency/throughput tuning. Ships with an interactive **public-facing demo UI** so
recruiters / hiring managers can click a single URL and exercise the API live.

## Live demo (built in)

The Dockerfile is multi-stage: it builds a React frontend (`frontend/`) and serves it directly from
FastAPI at `/`. Once deployed, a single public URL gives you:

- A hero / one-pager describing the platform.
- A **live request-stats panel** that polls `/api/stats` (total requests, RPS, p50/p95/p99 latency,
  error rate, uptime) and renders a Recharts area chart of recent throughput + latency.
- A one-click **⚡ Stress test (200 requests)** button that fires a 16-concurrency burst against the
  live API — the chart visibly spikes and the peak RPS is shown in real time. Designed so recruiters
  see throughput jump within the first 3 seconds of landing on the page.
- A **3-tab interactive API playground**:
  1. *Auth* — `POST /api/auth/register` and `POST /api/auth/login` directly from the browser.
  2. *Items CRUD* — create, list, delete items against your own account.
  3. *Raw request* — pick any method/path/body and fire it; see status, latency, and JSON response.

Each playground call hits the running FastAPI process. No mocks.

## One-click deploy

| Target  | File             | Notes                                                              |
|---------|------------------|--------------------------------------------------------------------|
| Fly.io  | `fly.toml`       | `fly launch --copy-config && fly postgres create && fly deploy`    |
| Render  | `render.yaml`    | "New Blueprint" → connect repo → both web + Postgres are provisioned |
| Docker  | `docker-compose.yml` | Local single-command boot                                       |
| Kubernetes | `k8s/`        | Production manifests (Deployment, HPA, Service, Ingress)           |

See the **Deployment** section below for full commands.

## Highlights

- **FastAPI + SQLAlchemy 2.0 + PostgreSQL** with index-aware schema and connection pooling tuned
  for high-concurrency reads.
- **Structured logging** with `structlog` (JSON in prod, pretty console in dev) and per-request IDs
  propagated through `X-Request-ID`.
- **Pydantic v2 settings** so every config value is environment-driven; missing required vars fail
  fast at boot.
- **Prometheus `/metrics`** endpoint exposed via `prometheus-fastapi-instrumentator`.
- **Alembic** migrations runnable both inside and outside the container.
- **GitHub Actions** CI/CD performs: ruff lint → pytest with ephemeral PostgreSQL → build &
  push image to GHCR → `kubectl apply` & rolling restart.
- **Kubernetes** manifests: Deployment (rolling updates, probes), Service, HPA (CPU+memory),
  Ingress, ConfigMap + Secret split.
- **Locust** load profile for benchmarking p50/p95/p99 latency and throughput cycles.

## Run locally

```bash
cp .env.example .env
docker compose up --build
# API:   http://localhost:8000/docs
# Health: http://localhost:8000/api/health
# Metrics: http://localhost:8000/metrics
```

Or without Docker:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL="postgresql+psycopg2://api:apipass@localhost:5432/api_engine"
alembic upgrade head
uvicorn app.main:app --reload
```

## Endpoints (overview)

| Method | Path                  | Auth | Description                |
|--------|-----------------------|------|----------------------------|
| GET    | `/api/health`         | —    | DB-backed readiness        |
| GET    | `/api/ready`          | —    | Liveness                   |
| GET    | `/api/stats`          | —    | Live request-stats (used by demo UI) |
| GET    | `/metrics`            | —    | Prometheus exposition      |
| POST   | `/api/auth/register`  | —    | Create account             |
| POST   | `/api/auth/login`     | —    | Issue JWT                  |
| GET    | `/api/users/me`       | ✅   | Current user               |
| GET    | `/api/items/`         | ✅   | Paginated list             |
| POST   | `/api/items/`         | ✅   | Create                     |
| GET    | `/api/items/{id}`     | ✅   | Detail                     |
| PATCH  | `/api/items/{id}`     | ✅   | Partial update             |
| DELETE | `/api/items/{id}`     | ✅   | Delete                     |

OpenAPI / Swagger UI is auto-generated at `/docs`.

## Tests

```bash
pytest -q
```

Tests use SQLite for speed; CI runs against a real PostgreSQL service container.

## Benchmarks

```bash
locust -f benchmarks/locustfile.py --host http://localhost:8000
```

Open <http://localhost:8089> and dial up concurrency. Combine with `EXPLAIN ANALYZE` against
PostgreSQL to drive an optimisation cycle: identify the slow endpoint → add/adjust an index
(see `idx_items_owner_created` for an example) → re-run Locust → compare p95.

## Kubernetes deployment

```bash
kubectl apply -f k8s/
kubectl -n api-engine get pods,svc,hpa
```

The HPA scales between **3** and **12** replicas based on CPU (65%) and memory (75%) utilisation.
Rolling updates use `maxSurge=1, maxUnavailable=0` for zero-downtime deploys. Update the image
reference in `k8s/deployment.yaml` to match your registry path.

## CI/CD pipeline (`.github/workflows/ci.yml`)

```
push → lint (ruff) → pytest (ephemeral postgres) → docker build → push to GHCR
     → kubectl apply k8s/ → set image → rollout status
```

Configure repository secrets:

| Secret        | Purpose                              |
|---------------|--------------------------------------|
| `KUBE_CONFIG` | base64-decoded kubeconfig (or raw)   |
| `GITHUB_TOKEN`| auto-provided, used to push to GHCR  |

## Project layout

```
app/
  main.py            # FastAPI app, middleware, structured logs, metrics, SPA mount
  config.py          # Pydantic settings (env-driven)
  logging_config.py  # structlog setup
  database.py        # SQLAlchemy engine + session factory
  models.py          # ORM models
  schemas.py         # Pydantic v2 DTOs
  deps.py            # Auth / RBAC dependencies
  routers/
    health.py
    stats.py         # Live RPS / p50-p95 used by the demo UI
    auth.py
    users.py
    items.py
frontend/            # React demo UI (dark/light, live stats, API playground)
alembic/             # Migrations
tests/               # Pytest test-suite
benchmarks/          # Locust load profiles
k8s/                 # Deployment, Service, HPA, Ingress, Config
.github/workflows/   # CI/CD
fly.toml             # Fly.io one-command deploy
render.yaml          # Render.com blueprint (web + managed postgres)
```

## Deployment

### Local (Docker Compose)
```bash
cp .env.example .env
docker compose up --build
# Demo UI:  http://localhost:8000/
# OpenAPI:  http://localhost:8000/docs
# Metrics:  http://localhost:8000/metrics
```

### Fly.io (recommended for a public-facing demo URL)
```bash
fly launch --copy-config --no-deploy
fly postgres create --name api-engine-db
fly postgres attach api-engine-db
fly secrets set JWT_SECRET="$(openssl rand -hex 32)"
fly deploy
fly open  # opens your https://<app>.fly.dev URL
```

### Render.com (Blueprint)
1. Push this repo to GitHub.
2. Render dashboard → **New** → **Blueprint** → select the repo.
3. Render reads `render.yaml`, provisions the Docker web service **and** a managed Postgres,
   and wires `DATABASE_URL` + auto-generated `JWT_SECRET` automatically.

### Kubernetes
```bash
kubectl apply -f k8s/
kubectl -n api-engine get pods,svc,hpa
```
