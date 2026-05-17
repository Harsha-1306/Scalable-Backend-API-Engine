import React, { useEffect, useState } from "react";
import Hero from "./components/Hero";
import LiveStats from "./components/LiveStats";
import Playground from "./components/Playground";

export default function App() {
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  return (
    <div className="page" data-testid="demo-page">
      <nav className="topnav">
        <div className="logo">
          <span className="logo-mark" />
          <span className="logo-text">API Engine</span>
          <span className="logo-tag">live demo</span>
        </div>
        <div className="nav-actions">
          <a className="nav-link" href="/docs" target="_blank" rel="noreferrer">OpenAPI</a>
          <a className="nav-link" href="/metrics" target="_blank" rel="noreferrer">Prometheus</a>
          <a className="nav-link" href="https://github.com/" target="_blank" rel="noreferrer">Source</a>
          <button
            className="theme-toggle"
            data-testid="theme-toggle"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
      </nav>

      <Hero />
      <LiveStats />
      <Playground />

      <footer className="foot">
        <div>FastAPI · PostgreSQL · Docker · GitHub Actions · Kubernetes</div>
        <div className="muted">Production-grade reference platform — every byte is open source.</div>
      </footer>
    </div>
  );
}
