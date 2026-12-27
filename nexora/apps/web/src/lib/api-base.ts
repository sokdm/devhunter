/**
 * API base resolution — no endpoint is hard-coded in the browser bundle.
 *
 * The browser always talks to the web app's own origin at `/api/v1`, where a
 * Next.js route handler proxies the request to the real API. The upstream URL
 * is resolved **at runtime** from the server environment, so changing
 * `API_URL` on Render takes effect on restart instead of requiring a rebuild
 * (Next only inlines `NEXT_PUBLIC_*` values at build time).
 *
 * Accepted server variables, in priority order:
 *   API_URL, API_BASE_URL, BACKEND_URL, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_API_BASE_URL
 */

/** Browser-facing prefix (same origin, served by the API proxy route). */
export const CLIENT_API_BASE = "/api/v1";

let refreshRequest: Promise<boolean> | null = null;
const NO_AUTO_REFRESH = ["/auth/login", "/auth/register", "/auth/refresh", "/auth/verify-email", "/auth/forgot-password", "/auth/reset-password", "/auth/mfa/verify"];

async function rotateSession(): Promise<boolean> {
  if (!refreshRequest) {
    refreshRequest = fetch(`${CLIENT_API_BASE}/auth/refresh`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}",
    }).then((response) => response.ok).catch(() => false).finally(() => { refreshRequest = null; });
  }
  return refreshRequest;
}

/** Retry a cookie-authenticated API request once after rotating an expired access token. */
export async function fetchWithSession(url: string, init?: RequestInit): Promise<Response> {
  const send = () => fetch(url, { credentials: "include", ...init });
  const response = await send();
  if (response.status !== 401 || NO_AUTO_REFRESH.some((path) => url.includes(path))) return response;
  return await rotateSession() ? send() : response;
}

const SERVER_ENV_KEYS = ["API_URL", "API_BASE_URL", "BACKEND_URL", "NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_API_BASE_URL"] as const;

/**
 * Normalises an API base URL:
 *  - `https://api.example.com`            → `https://api.example.com/api/v1`
 *  - `https://api.example.com/api/v1/`    → `https://api.example.com/api/v1`
 *  - `nexora-api:10000` (Render internal) → `http://nexora-api:10000/api/v1`
 *  - `/backend`                           → `/backend`
 * Returns null for empty/invalid values so callers can fall through.
 */
export function normalizeApiBase(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  let value = raw.trim().replace(/^["']|["']$/g, "");
  if (!value) return null;

  if (value.startsWith("/")) {
    value = value.replace(/\/+$/, "");
    return value || CLIENT_API_BASE;
  }

  if (!/^https?:\/\//i.test(value)) {
    // Bare host[:port] (common for Render private networking). Public hosts get
    // https; single-label hostnames stay on http.
    const isHostPort = /^[a-z0-9._-]+(:\d+)?(\/|$)/i.test(value);
    if (!isHostPort) return null;
    const isPublicHost = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/|$)/i.test(value);
    value = `${isPublicHost ? "https" : "http"}://${value}`;
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  let pathname = url.pathname.replace(/\/+$/, "");
  if (!/\/api\/v1$/i.test(pathname)) {
    pathname = /\/api$/i.test(pathname) ? `${pathname}/v1` : `${pathname}/api/v1`;
  }
  url.pathname = pathname.replace(/\/{2,}/g, "/");
  url.search = "";
  url.hash = "";
  const normalised = url.toString().replace(/\/$/, "");
  return normalised || null;
}

/** Resolves the upstream API from the runtime environment (server-side only). */
export function resolveUpstreamApiBase(env: Record<string, string | undefined> = process.env): string | null {
  for (const key of SERVER_ENV_KEYS) {
    const resolved = normalizeApiBase(env[key]);
    if (resolved) return resolved;
  }
  // Local development convenience only — never used in a production runtime.
  if (env.NODE_ENV !== "production") return "http://localhost:4000/api/v1";
  return null;
}

/** Joins the upstream base, path segments and query string without double slashes. */
export function buildUpstreamUrl(base: string, segments: readonly string[], search = ""): string {
  const path = segments.map((segment) => encodeURIComponent(segment)).join("/");
  const suffix = search && !search.startsWith("?") ? `?${search}` : search;
  return `${base.replace(/\/+$/, "")}/${path}${suffix}`;
}

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
  "accept-encoding",
  "expect",
]);

/**
 * Headers safe to forward upstream. Browser `origin`/`referer` are dropped so
 * the API's CORS middleware treats the call as server-to-server instead of
 * rejecting the web app's origin; the proxy is same-origin from the browser's
 * point of view.
 */
export function forwardRequestHeaders(headers: Headers): Headers {
  const out = new Headers();
  headers.forEach((value, key) => {
    const name = key.toLowerCase();
    if (HOP_BY_HOP.has(name)) return;
    if (name === "origin" || name === "referer") return;
    if (name.startsWith("sec-fetch-") || name.startsWith("sec-ch-")) return;
    out.set(key, value);
  });
  out.set("accept-encoding", "identity");
  return out;
}

/** Response headers safe to relay to the browser (streaming + cookies preserved). */
export function forwardResponseHeaders(headers: Headers): Headers {
  const out = new Headers();
  headers.forEach((value, key) => {
    const name = key.toLowerCase();
    if (name === "content-encoding" || name === "content-length" || name === "transfer-encoding" || name === "connection") return;
    if (name === "set-cookie") return; // handled separately via getSetCookie()
    out.set(key, value);
  });
  return out;
}
