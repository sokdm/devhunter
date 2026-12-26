import { NextResponse } from "next/server";
import { buildUpstreamUrl, forwardRequestHeaders, forwardResponseHeaders, resolveUpstreamApiBase } from "@/lib/api-base";

/**
 * Same-origin API proxy.
 *
 * The browser only ever calls `/api/v1/*` on the admin console. This handler resolves
 * the real API from the server environment at request time and relays the call,
 * including cookies (so sessions work without CORS/SameSite problems), file
 * uploads and server-sent events (lesson generation, chat streaming, speech).
 *
 * The upstream URL is never exposed to the browser and no secrets are logged.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const UPSTREAM_TIMEOUT_MS = 5 * 60 * 1000;

function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ success: false, error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

async function proxy(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const base = resolveUpstreamApiBase(process.env);
  if (!base) {
    return jsonError(
      503,
      "API_NOT_CONFIGURED",
      "The Nexora API is not configured on this admin service. Set API_URL (for example https://your-api.onrender.com) and restart the admin service — no rebuild is needed.",
    );
  }

  const { path = [] } = await context.params;
  const requestUrl = new URL(request.url);
  const url = buildUpstreamUrl(base, path, requestUrl.search);

  const method = request.method.toUpperCase();
  const headers = forwardRequestHeaders(request.headers);

  // Relay the client's IP so API rate limiting is per student, not per proxy.
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) headers.set("x-forwarded-proto", forwardedProto);

  let body: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    try {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > 0) body = buffer;
    } catch {
      return jsonError(400, "INVALID_BODY", "The request body could not be read.");
    }
  }

  const timeout = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
  const signal = typeof AbortSignal.any === "function" ? AbortSignal.any([request.signal, timeout]) : timeout;

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    const aborted = request.signal.aborted;
    if (!aborted) console.error("[api-proxy] upstream request failed:", error instanceof Error ? error.message : error);
    if (aborted) return new NextResponse(null, { status: 499 });
    return jsonError(502, "API_UNREACHABLE", "Nexora could not reach the API service. Please try again in a moment.");
  }

  const responseHeaders = forwardResponseHeaders(upstream.headers);
  // Multiple Set-Cookie headers must be relayed individually.
  const cookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  for (const cookie of cookies) responseHeaders.append("set-cookie", cookie);

  if (!upstream.body || method === "HEAD" || upstream.status === 204 || upstream.status === 304) {
    return new NextResponse(null, { status: upstream.status, headers: responseHeaders });
  }

  return new NextResponse(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = async () => new NextResponse(null, { status: 204, headers: { Allow: "GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS" } });
