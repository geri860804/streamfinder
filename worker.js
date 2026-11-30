// StreamFinder public TMDB proxy for Cloudflare Workers.
// In Cloudflare, add a Worker secret named TMDB_API_KEY (TMDB v3 API key).
const ALLOWED_ORIGIN = "https://geri860804.github.io";
const TMDB_API = "https://api.themoviedb.org/3";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) }
  });
}

function allowedPath(path) {
  if (/^\/search\/(movie|tv)$/.test(path)) return true;
  if (/^\/trending\/(movie|tv)\/week$/.test(path)) return true;
  return /^\/(movie|tv)\/\d+\/(watch\/providers|external_ids)$/.test(path);
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed" }, 403, origin);
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, origin);
    const incoming = new URL(request.url);
    const path = incoming.pathname.replace(/^\/api/, "");

    if (path === "/omdb") {
      if (!env.OMDB_API_KEY) return json({ error: "OMDb API key is not configured" }, 503, origin);
      const imdbId = incoming.searchParams.get("i") || "";
      if (!/^tt\d+$/.test(imdbId)) return json({ error: "Invalid IMDb ID" }, 400, origin);
      try {
        const target = new URL("https://www.omdbapi.com/");
        target.searchParams.set("i", imdbId);
        target.searchParams.set("apikey", env.OMDB_API_KEY);
        const upstream = await fetch(target.toString(), { headers: { "Accept": "application/json" } });
        return new Response(await upstream.text(), {
          status: upstream.status,
          headers: { "Content-Type": upstream.headers.get("Content-Type") || "application/json", "Cache-Control": "public, max-age=86400", ...cors(origin) }
        });
      } catch {
        return json({ error: "OMDb service is temporarily unavailable" }, 502, origin);
      }
    }

    if (!env.TMDB_API_KEY) return json({ error: "Server API key is not configured" }, 503, origin);
    if (!allowedPath(path)) return json({ error: "Endpoint not allowed" }, 404, origin);

    const target = new URL(TMDB_API + path);
    const permitted = path.startsWith("/search/")
      ? ["query", "include_adult", "page", "language"]
      : ["language"];
    for (const name of permitted) {
      const value = incoming.searchParams.get(name);
      if (value !== null) target.searchParams.set(name, value);
    }
    target.searchParams.set("api_key", env.TMDB_API_KEY);
    target.searchParams.set("language", target.searchParams.get("language") || "hu-HU");

    try {
      const upstream = await fetch(target.toString(), {
        headers: { "Accept": "application/json" }
      });
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type": upstream.headers.get("Content-Type") || "application/json",
          "Cache-Control": path.includes("/watch/providers") ? "public, max-age=900" : "public, max-age=300",
          ...cors(origin)
        }
      });
    } catch {
      return json({ error: "TMDB service is temporarily unavailable" }, 502, origin);
    }
  }
};
