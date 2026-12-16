// Nelva video gate: checks an access code and returns short-lived signed Cloudflare Stream tokens.
// Codes live in KV as  code:<CODE>  ->  {"label":"Who it is for","expires":"2027-03-31","revoked":false}

const VIDEOS = {
  care:   "3fe4ac6e84738033c72d83a39c4e8fe8",
  dental: "db0bfb1a9823907fbe1a5ae02d7c7bc9",
  jaw:    "06769fe6a2d4e75abe7e960f15b74b7b",
  sinus:  "b2753b0e8f9ee39057085d160dec361a",
  irrig:  "9cffde6f3c6ca0bf07908074877c5bf1"
};
const MAX_FAILS = 8, FAIL_WINDOW = 600; // 8 wrong codes per IP per 10 minutes

const json = (obj, status, cors) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors } });

export default {
  async fetch(req, env) {
    const allowed = env.ALLOWED_ORIGINS.split(",").map(s => s.trim()).filter(Boolean);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return json({ error: "method" }, 405, cors);
    if (!allowed.includes(origin)) return json({ error: "origin" }, 403, cors);

    let body;
    try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400, cors); }
    const code = String(body.code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!code || code.length > 64) return json({ error: "invalid" }, 401, cors);

    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    const failKey = "fail:" + ip;
    const fails = parseInt((await env.CODES.get(failKey)) || "0", 10);
    if (fails >= MAX_FAILS) return json({ error: "too_many" }, 429, cors);

    const rec = await env.CODES.get("code:" + code, "json");
    const expired = rec && rec.expires && Date.now() > Date.parse(rec.expires + "T23:59:59Z");
    if (!rec || rec.revoked || expired) {
      await env.CODES.put(failKey, String(fails + 1), { expirationTtl: FAIL_WINDOW });
      return json({ error: "invalid" }, 401, cors);
    }

    const ttl = parseInt(env.TOKEN_TTL_SECONDS || "3600", 10);
    const exp = Math.floor(Date.now() / 1000) + ttl;
    const entries = await Promise.all(Object.entries(VIDEOS).map(async ([key, id]) => {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.ACCOUNT_ID}/stream/${id}/token`, {
        method: "POST",
        headers: { Authorization: "Bearer " + env.STREAM_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify({ exp })
      });
      const d = await r.json();
      if (!d.success) throw new Error("token_failed " + key);
      return [key, d.result.token];
    })).catch(() => null);
    if (!entries) return json({ error: "server" }, 502, cors);

    return json({ tokens: Object.fromEntries(entries), expiresAt: exp * 1000, label: rec.label || "" }, 200, cors);
  }
};
