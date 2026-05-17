import axios from "axios";

// When served by FastAPI in production, the frontend lives at "/" and the API
// is on the same origin under "/api". In dev (yarn start) CRA proxies to :8000.
const BASE = process.env.REACT_APP_API_BASE || "";

export const api = axios.create({ baseURL: BASE });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem("demo_token");
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) localStorage.removeItem("demo_token");
    return Promise.reject(err);
  }
);
