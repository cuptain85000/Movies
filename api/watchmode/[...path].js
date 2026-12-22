const ALLOWED = new Set(["search","list-titles"]);
const API_BASE = "https://api.watchmode.com/v1";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "x-watchmode-key,content-type");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const key = String(req.headers["x-watchmode-key"] || "").trim();
  if (!key || key.length > 256) return res.status(401).json({ error: "Add your Watchmode API key in Settings." });

  const rawPath = req.query.path;
  const parts = Array.isArray(rawPath) ? rawPath : (typeof rawPath === "string" ? rawPath.split("/") : []);
  let endpoint = "";
  if (parts.length === 1 && ALLOWED.has(parts[0])) endpoint = "/" + parts[0] + "/";
  else if (parts.length === 3 && parts[0] === "title" && /^\d+$/.test(parts[1]) && ["details", "sources"].includes(parts[2])) {
    endpoint = "/title/" + parts[1] + "/" + parts[2] + "/";
  } else {
    return res.status(404).json({ error: "Catalog endpoint not allowed." });
  }

  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(req.query)) {
    if (name === "path" || typeof value === "object" || value === undefined) continue;
    if (!/^[a-zA-Z0-9_]+$/.test(name)) continue;
    params.set(name, String(value));
  }

  try {
    const upstream = await fetch(API_BASE + endpoint + "?" + params.toString(), {
      headers: { "X-API-Key": key, "Accept": "application/json" }
    });
    const body = await upstream.text();
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    return res.status(upstream.status).send(body);
  } catch (error) {
    return res.status(502).json({ error: "Unable to reach the catalog provider. Please try again." });
  }
};