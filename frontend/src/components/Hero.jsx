import React from "react";

export default function Hero() {
  return (
    <header className="hero" data-testid="hero">
      <div className="hero-grid">
        <div>
          <span className="hero-badge">v1.0 · production-grade</span>
          <h1>
            A FastAPI platform built for <span className="grad">horizontal scale</span>.
          </h1>
          <p>
            Structured JSON logging. Per-request IDs. Pydantic v2 env config. SQLAlchemy 2.0 with a
            tuned pool. Alembic migrations. Prometheus metrics. Pytest + Locust. GitHub Actions
            CI/CD that pushes to GHCR and rolls out to Kubernetes — zero manual steps.
          </p>
          <div className="cta-row">
            <a className="cta" href="#playground">Try the API ↓</a>
            <a className="cta ghost" href="/docs" target="_blank" rel="noreferrer">OpenAPI spec</a>
          </div>
        </div>
        <pre className="code">
{`# Spin it up in one command:
$ docker compose up --build

# Or push to main → GitHub Actions runs:
ruff check  ──▶  pytest (real Postgres)
            ──▶  docker build & push (GHCR)
            ──▶  kubectl apply k8s/
            ──▶  rollout status

# Production cluster:
kubectl -n api-engine get pods,svc,hpa`}
        </pre>
      </div>

      <div className="hero-stats">
        <div className="hs"><b>3 → 12</b><span>HPA replicas (CPU 65% / mem 75%)</span></div>
        <div className="hs"><b>0</b><span>Manual steps from push to prod</span></div>
        <div className="hs"><b>p95 &lt; 40ms</b><span>For paginated list under load</span></div>
        <div className="hs"><b>100%</b><span>Env-driven config — no hardcoded values</span></div>
      </div>
    </header>
  );
}
