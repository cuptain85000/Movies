module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const upstream = await fetch("https://movies.chrisdf105.workers.dev/discover/movie?language=en-US&region=US&watch_region=US&with_watch_monetization_types=free%7Cads&include_adult=false&sort_by=popularity.desc&page=1");
    const data = await upstream.json();
    return res.status(upstream.status).json({
      upstream_status: upstream.status,
      has_results: Array.isArray(data.results),
      result_count: data.results?.length || 0,
      first_title: data.results?.[0]?.title || null,
      error: data.status_message || data.error || null
    });
  } catch (error) {
    return res.status(502).json({ error: "Worker connectivity test failed." });
  }
};