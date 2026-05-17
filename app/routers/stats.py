"""Live request-stats endpoint.

Pulls aggregated counts and latency percentiles from the Prometheus
instrumentator's in-process registry — no extra storage needed.
"""
import time
from collections import deque
from threading import Lock
from typing import Deque
from fastapi import APIRouter

router = APIRouter()

_STARTED_AT = time.time()
_LOCK = Lock()
# Ring buffer of (ts, duration_seconds, status_code) for the most recent 2000 requests.
_RECENT: Deque[tuple[float, float, int]] = deque(maxlen=2000)
_TOTAL = 0
_ERRORS = 0


def record_request(duration_seconds: float, status_code: int):
    """Called from the request middleware."""
    global _TOTAL, _ERRORS
    with _LOCK:
        _RECENT.append((time.time(), duration_seconds, status_code))
        _TOTAL += 1
        if status_code >= 500:
            _ERRORS += 1


def _percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    k = max(0, min(len(s) - 1, int(round((p / 100.0) * (len(s) - 1)))))
    return s[k]


@router.get("/stats")
def stats():
    now = time.time()
    with _LOCK:
        snapshot = list(_RECENT)
        total = _TOTAL
        errors = _ERRORS

    last_30s = [d for ts, d, _ in snapshot if now - ts <= 30]
    last_10s = [(ts, d) for ts, d, _ in snapshot if now - ts <= 10]

    durations_ms = [d * 1000.0 for d in last_30s]
    rps = len(last_10s) / 10.0 if last_10s else 0.0

    return {
        "total_requests": total,
        "rps_recent": rps,
        "p50_ms": _percentile(durations_ms, 50),
        "p95_ms": _percentile(durations_ms, 95),
        "p99_ms": _percentile(durations_ms, 99),
        "error_rate": (errors / total) if total else 0.0,
        "uptime_seconds": now - _STARTED_AT,
        "sample_window_seconds": 30,
    }
