import React, { useEffect, useRef, useState } from "react";
import { api } from "../api";
import {
  AreaChart, Area, XAxis, YAxis, ResponsiveContainer, CartesianGrid, Tooltip
} from "recharts";

export default function LiveStats() {
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadRunning, setLoadRunning] = useState(false);
  const [loadProgress, setLoadProgress] = useState({ done: 0, total: 0, peakRps: 0 });
  const abortRef = useRef(false);

  async function load() {
    try {
      const { data } = await api.get("/api/stats");
      setStats(data);
      setHistory((h) => {
        const next = [...h, { t: new Date().toLocaleTimeString(), rps: data.rps_recent, p95: data.p95_ms }];
        return next.slice(-30);
      });
    } catch {}
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, []);

  async function runLoadTest() {
    if (loadRunning) {
      abortRef.current = true;
      return;
    }
    abortRef.current = false;
    setLoadRunning(true);
    const TOTAL = 200;
    const CONCURRENCY = 16;
    setLoadProgress({ done: 0, total: TOTAL, peakRps: 0 });

    let done = 0;
    let peakRps = 0;
    let queued = 0;

    async function fireOne() {
      // Mix request types so the demo exercises real endpoints.
      const targets = ["/api/health", "/api/stats", "/api/ready", "/api/health"];
      const url = targets[Math.floor(Math.random() * targets.length)];
      try { await api.get(url); } catch {}
      done += 1;
      setLoadProgress((p) => ({ ...p, done }));
    }

    async function worker() {
      while (queued < TOTAL && !abortRef.current) {
        queued += 1;
        await fireOne();
      }
    }

    // Sample RPS while load runs so we capture the peak
    const sampler = setInterval(async () => {
      try {
        const { data } = await api.get("/api/stats");
        if (data.rps_recent > peakRps) {
          peakRps = data.rps_recent;
          setLoadProgress((p) => ({ ...p, peakRps }));
        }
        load();
      } catch {}
    }, 400);

    const workers = Array.from({ length: CONCURRENCY }, () => worker());
    await Promise.all(workers);

    clearInterval(sampler);
    // Final refresh to update chart with end-of-load state
    setTimeout(load, 200);
    setLoadRunning(false);
    abortRef.current = false;
  }

  if (!stats) {
    return (
      <section className="stats" data-testid="live-stats">
        <h2>Live stats</h2>
        <p className="muted">Loading…</p>
      </section>
    );
  }

  const pct = loadProgress.total > 0 ? Math.round((loadProgress.done / loadProgress.total) * 100) : 0;

  return (
    <section className="stats" data-testid="live-stats">
      <div className="stats-head">
        <div>
          <h2>Live request stats</h2>
          <p className="muted">Aggregated from the server's own instrumented middleware. Refresh every 2 s.</p>
        </div>
        <div className="stats-head-actions">
          <button
            className={`load-btn ${loadRunning ? "running" : ""}`}
            data-testid="stress-test-btn"
            onClick={runLoadTest}
            title="Fire 200 requests against the running API"
          >
            <span className="bolt">⚡</span>
            {loadRunning ? `Stress test… ${pct}%` : "Run stress test (200 reqs)"}
          </button>
          <span className="pulse">● live</span>
        </div>
      </div>

      {loadRunning || loadProgress.done > 0 ? (
        <div className="load-bar-wrap" data-testid="load-bar">
          <div className="load-bar"><div className="load-bar-fill" style={{ width: `${pct}%` }} /></div>
          <div className="load-bar-meta">
            <span>{loadProgress.done} / {loadProgress.total} requests</span>
            {loadProgress.peakRps > 0 && (
              <span>peak <b>{loadProgress.peakRps.toFixed(1)} rps</b></span>
            )}
          </div>
        </div>
      ) : null}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total requests</div>
          <div className="stat-value" data-testid="stat-total">{stats.total_requests.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Requests / sec</div>
          <div className="stat-value" data-testid="stat-rps">{stats.rps_recent.toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">p50 latency</div>
          <div className="stat-value" data-testid="stat-p50">{stats.p50_ms.toFixed(1)} ms</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">p95 latency</div>
          <div className="stat-value" data-testid="stat-p95">{stats.p95_ms.toFixed(1)} ms</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Error rate</div>
          <div className="stat-value">{(stats.error_rate * 100).toFixed(2)}%</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Uptime</div>
          <div className="stat-value">{Math.floor(stats.uptime_seconds / 60)}m {Math.floor(stats.uptime_seconds % 60)}s</div>
        </div>
      </div>

      <div className="chart-box">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={history}>
            <defs>
              <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7c5cff" stopOpacity={0.7} />
                <stop offset="100%" stopColor="#7c5cff" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="t" stroke="var(--muted)" tick={{ fontSize: 11 }} />
            <YAxis stroke="var(--muted)" tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: "var(--panel)", border: "1px solid var(--border)", color: "var(--text)" }}
            />
            <Area type="monotone" dataKey="rps" stroke="#7c5cff" fill="url(#g1)" strokeWidth={2} />
            <Area type="monotone" dataKey="p95" stroke="#22d3ee" fill="url(#g2)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
