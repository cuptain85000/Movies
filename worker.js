/**
 * FreeFlix Finder — TMDB proxy
 * Deploy as the existing Cloudflare Worker service "movies".
 * Required Cloudflare secret: TMDB_KEY (TMDB API Read Access Token).
 */

const SITE_ORIGIN = "https://freeflix-finder.vercel.app";
const TMDB_BASE = "https://api.themoviedb.org/3";

const ROUTES = [
  /^\/discover\/movie$/,
  /^\/search\/movie$/,
  /^\/trending\/movie\/week$/,
  /^\/genre\/movie\/list$/,
  /^\/watch\/providers\/movie$/,
  /^\/movie\/(\d+)$/,
  /^\/movie\/(\d+)\/watch\/providers$/,
  /^\/movie\/(\d+)\/recommendations$/,
  /^\/movie\/(\d+)\/credits$/
];

const ALLOWED_QUERY = new Set([
  "page", "query", "include_adult", "language", "region",
  "sort_by", "with_genres", "primary_release_year",
  "primary_release_date.gte", "primary_release_date.lte",
  "vote_average.gte", "vote_count.gte", "vote_count.lte", "with_runtime.lte",
  "with_runtime.gte", "watch_region", "with_watch_providers", "with_watch_monetization_types",
  "certification_country", "certification", "year", "append_to_response"
]);

// Ignore common analytics parameters added by browsers and link previews.
const TRACKING_QUERY = /^(utm_[a-z0-9_]+|gclid|dclid|fbclid|msclkid|mc_cid|mc_eid)$/i;

function corsHeaders(origin) {
  const headers = new Headers({
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400"
  });
  if (origin === SITE_ORIGIN) headers.set("Access-Control-Allow-Origin", SITE_ORIGIN);
  return headers;
}

function json(data, status, headers) {
  const h = new Headers(headers || {});
  h.set("Content-Type", "application/json; charset=utf-8");
  h.set("X-Content-Type-Options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers: h });
}

function validQuery(name, value) {
  if (!ALLOWED_QUERY.has(name) || value.length > 200) return false;
  if (name === "page") return /^[1-9]\d{0,2}$/.test(value);
  if (name === "query") return value.trim().length > 0;
  if (name === "include_adult") return value === "true" || value === "false";
  if (name === "language") return /^[a-z]{2,3}(-[A-Z]{2})?$/.test(value);
  if (["region", "watch_region", "certification_country"].includes(name)) return /^[A-Z]{2}$/.test(value);
  if (name === "with_genres" || name === "with_watch_providers") return /^[\d,|.-]+$/.test(value);
  if (name === "with_watch_monetization_types") return /^(free|ads)(\\|(free|ads))*$/.test(value);
  if (name === "sort_by") return /^[a-z_.]+\.(asc|desc)$/.test(value);
  if (/^(primary_release_year|year)$/.test(name)) return /^\d{4}$/.test(value);
  if (/^primary_release_date\.(gte|lte)$/.test(name)) return /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (/^(vote_average|vote_count)\\.(gte|lte)$|^with_runtime\\.(lte|gte)$/.test(name)) return /^\\d{1,3}(\\.\\d{1,2})?$/.test(value);
  if (name === "certification") return /^[A-Z0-9-]{1,8}$/.test(value);
  if (name === "append_to_response") return /^(credits|videos|recommendations|watch\\/providers)(,(credits|videos|recommendations|watch\\/providers))*$/.test(value);
  return false;
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin");
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      if (origin && origin !== SITE_ORIGIN) return new Response(null, { status: 403, headers });
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "GET") return json({ error: "Method not allowed." }, 405, headers);
    if (origin && origin !== SITE_ORIGIN) return json({ error: "Origin not allowed." }, 403, headers);
    if (!env.TMDB_KEY || typeof env.TMDB_KEY !== "string") {
      return json({ error: "TMDB proxy is not configured. Add the TMDB_KEY secret in Cloudflare." }, 503, headers);
    }

    const incoming = new URL(request.url);
    const path = incoming.pathname.replace(/\/$/, "") || "/";
    if (!ROUTES.some((pattern) => pattern.test(path))) {
      return json({ error: "Endpoint not allowed." }, 404, headers);
    }

    const upstreamUrl = new URL(TMDB_BASE + path);
    for (const [name, value] of incoming.searchParams.entries()) {
      if (TRACKING_QUERY.test(name)) continue;
      if (!validQuery(name, value)) {
        return json({ error: "Invalid or unsupported query parameter: " + name }, 400, headers);
      }
      upstreamUrl.searchParams.set(name, value);
    }

    const cacheKey = new Request(upstreamUrl.toString(), { method: "GET" });
    const cache = caches.default;

    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const responseHeaders = new Headers(cached.headers);
        for (const [key, value] of headers.entries()) responseHeaders.set(key, value);
        return new Response(cached.body, { status: cached.status, headers: responseHeaders });
      }

      const upstream = await fetch(upstreamUrl.toString(), {
        method: "GET",
        headers: {
          "Authorization": "Bearer " + env.TMDB_KEY.trim(),
          "Accept": "application/json"
        }
      });

      const body = await upstream.text();
      const responseHeaders = new Headers(headers);
      responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/json; charset=utf-8");
      responseHeaders.set("X-Content-Type-Options", "nosniff");

      if (upstream.ok) {
        responseHeaders.set("Cache-Control", "public, max-age=300");
        const cacheResponse = new Response(body, { status: upstream.status, headers: responseHeaders });
        ctx.waitUntil(cache.put(cacheKey, cacheResponse.clone()));
      } else {
        responseHeaders.set("Cache-Control", "no-store");
      }
      return new Response(body, { status: upstream.status, headers: responseHeaders });
    } catch (_error) {
      return json({ error: "The movie catalog is temporarily unavailable. Please try again." }, 502, headers);
    }
  }
};
