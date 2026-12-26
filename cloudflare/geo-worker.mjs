const ALLOWED_ORIGINS = new Set([
  "https://presscheck-pied.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

function buildCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://presscheck-pied.vercel.app";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

export default {
  async fetch(request) {
    const cors = buildCorsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const rawCountry = String(request.cf?.country || "UNSET").trim().toUpperCase();
    const locale = rawCountry === "ID" ? "id" : "en";

    return new Response(
      JSON.stringify({
        country: rawCountry || "UNSET",
        locale,
        edge: "cloudflare",
      }),
      {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      }
    );
  },
};
