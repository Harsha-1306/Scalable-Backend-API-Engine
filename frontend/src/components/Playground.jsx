import React, { useEffect, useState } from "react";
import { api } from "../api";

function pretty(obj) {
  try { return JSON.stringify(obj, null, 2); } catch { return String(obj); }
}

export default function Playground() {
  const [tab, setTab] = useState("auth");
  const [token, setToken] = useState(localStorage.getItem("demo_token") || "");
  const [me, setMe] = useState(null);

  useEffect(() => {
    if (!token) { setMe(null); return; }
    api.get("/api/users/me").then((r) => setMe(r.data)).catch(() => setMe(null));
  }, [token]);

  function setT(t) {
    if (t) localStorage.setItem("demo_token", t); else localStorage.removeItem("demo_token");
    setToken(t || "");
  }

  return (
    <section className="playground" id="playground" data-testid="playground">
      <div className="pg-head">
        <h2>Interactive API playground</h2>
        <p className="muted">Every call below hits the running FastAPI backend. No mocks.</p>
      </div>
      <div className="tabs">
        <button className={`tab ${tab === "auth" ? "active" : ""}`} data-testid="tab-auth" onClick={() => setTab("auth")}>1. Auth</button>
        <button className={`tab ${tab === "items" ? "active" : ""}`} data-testid="tab-items" onClick={() => setTab("items")}>2. Items CRUD</button>
        <button className={`tab ${tab === "raw" ? "active" : ""}`} data-testid="tab-raw" onClick={() => setTab("raw")}>3. Raw request</button>
      </div>
      <div className="tab-status">
        {me ? (
          <span data-testid="auth-status">
            Signed in as <b>{me.email}</b> ({me.role}) ·{" "}
            <button className="link" data-testid="signout-btn" onClick={() => setT("")}>sign out</button>
          </span>
        ) : (
          <span className="muted" data-testid="auth-status">Not authenticated — start with the Auth tab.</span>
        )}
      </div>

      {tab === "auth" && <AuthPanel setT={setT} />}
      {tab === "items" && <ItemsPanel authed={!!me} />}
      {tab === "raw" && <RawPanel />}
    </section>
  );
}

function AuthPanel({ setT }) {
  const [email, setEmail] = useState(`demo${Math.floor(Math.random() * 99999)}@playground.dev`);
  const [password, setPassword] = useState("demo12345");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function register() {
    setBusy(true);
    try {
      const r = await api.post("/api/auth/register", { email, full_name: "Demo User", password });
      setResult({ ok: true, body: r.data, status: r.status });
    } catch (e) { setResult({ ok: false, body: e.response?.data || { error: e.message }, status: e.response?.status }); }
    setBusy(false);
  }
  async function login() {
    setBusy(true);
    try {
      const r = await api.post("/api/auth/login", { email, password });
      setT(r.data.access_token);
      setResult({ ok: true, body: r.data, status: r.status });
    } catch (e) { setResult({ ok: false, body: e.response?.data || { error: e.message }, status: e.response?.status }); }
    setBusy(false);
  }

  return (
    <div className="pg-grid">
      <div className="pg-form">
        <label>Email</label>
        <input data-testid="auth-email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label>Password</label>
        <input data-testid="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="pg-actions">
          <button data-testid="auth-register" disabled={busy} onClick={register}>POST /api/auth/register</button>
          <button data-testid="auth-login" disabled={busy} className="primary" onClick={login}>POST /api/auth/login</button>
        </div>
      </div>
      <ResultPane result={result} />
    </div>
  );
}

function ItemsPanel({ authed }) {
  const [title, setTitle] = useState("Widget");
  const [price, setPrice] = useState("9.99");
  const [items, setItems] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const r = await api.get("/api/items/?page=1&page_size=20");
      setItems(r.data.items);
      setResult({ ok: true, status: r.status, body: r.data });
    } catch (e) { setResult({ ok: false, status: e.response?.status, body: e.response?.data || { error: e.message } }); }
  }

  useEffect(() => { if (authed) refresh(); }, [authed]);

  async function create() {
    setBusy(true);
    try {
      const r = await api.post("/api/items/", { title, price: Number(price) || 0 });
      setResult({ ok: true, status: r.status, body: r.data });
      refresh();
    } catch (e) { setResult({ ok: false, status: e.response?.status, body: e.response?.data || { error: e.message } }); }
    setBusy(false);
  }
  async function remove(id) {
    try {
      const r = await api.delete(`/api/items/${id}`);
      setResult({ ok: true, status: r.status, body: { deleted: id } });
      refresh();
    } catch (e) { setResult({ ok: false, status: e.response?.status, body: e.response?.data || { error: e.message } }); }
  }

  if (!authed) return <p className="muted center">Sign in via the Auth tab first to manage items.</p>;

  return (
    <div className="pg-grid">
      <div className="pg-form">
        <label>Title</label>
        <input data-testid="item-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Price (USD)</label>
        <input data-testid="item-price" value={price} onChange={(e) => setPrice(e.target.value)} />
        <div className="pg-actions">
          <button data-testid="item-create" className="primary" disabled={busy} onClick={create}>POST /api/items/</button>
          <button data-testid="item-refresh" onClick={refresh}>GET /api/items/</button>
        </div>
        <div className="items-list">
          {items.length === 0 && <div className="muted">No items yet.</div>}
          {items.map((it) => (
            <div key={it.id} className="item-row" data-testid={`item-${it.id}`}>
              <div>
                <b>{it.title}</b>
                <span className="muted"> · ${it.price.toFixed(2)} · #{it.id}</span>
              </div>
              <button className="link danger" onClick={() => remove(it.id)} data-testid={`item-delete-${it.id}`}>delete</button>
            </div>
          ))}
        </div>
      </div>
      <ResultPane result={result} />
    </div>
  );
}

function RawPanel() {
  const [method, setMethod] = useState("GET");
  const [path, setPath] = useState("/api/health");
  const [body, setBody] = useState("");
  const [result, setResult] = useState(null);

  async function send() {
    try {
      const t0 = performance.now();
      const cfg = { method, url: path };
      if (body && method !== "GET") {
        try { cfg.data = JSON.parse(body); } catch { cfg.data = body; }
      }
      const r = await api(cfg);
      const dur = (performance.now() - t0).toFixed(1);
      setResult({ ok: true, status: r.status, body: r.data, duration_ms: dur });
    } catch (e) {
      setResult({ ok: false, status: e.response?.status, body: e.response?.data || { error: e.message } });
    }
  }

  return (
    <div className="pg-grid">
      <div className="pg-form">
        <label>Method</label>
        <select data-testid="raw-method" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option>GET</option><option>POST</option><option>PATCH</option><option>DELETE</option>
        </select>
        <label>Path</label>
        <input data-testid="raw-path" value={path} onChange={(e) => setPath(e.target.value)} />
        <label>JSON body (POST/PATCH)</label>
        <textarea
          rows={5}
          data-testid="raw-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder='{"title": "..."}'
        />
        <div className="pg-actions">
          <button data-testid="raw-send" className="primary" onClick={send}>Send →</button>
        </div>
      </div>
      <ResultPane result={result} />
    </div>
  );
}

function ResultPane({ result }) {
  if (!result) return <div className="pg-result empty">Run a request to see the response here.</div>;
  return (
    <div className={`pg-result ${result.ok ? "ok" : "err"}`} data-testid="pg-result">
      <header>
        <span className={`status-pill ${result.ok ? "ok" : "err"}`}>HTTP {result.status || "—"}</span>
        {result.duration_ms && <span className="dur">{result.duration_ms} ms</span>}
      </header>
      <pre>{pretty(result.body)}</pre>
    </div>
  );
}
