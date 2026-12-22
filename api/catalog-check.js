module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const base = "https://movies.chrisdf105.workers.dev";
  try {
    const headers = { Origin: "https://freeflix-finder.vercel.app" };
    const [movie, providers, credits, genres] = await Promise.all([
      fetch(base + "/discover/movie?language=en-US&region=US&watch_region=US&with_watch_monetization_types=free%7Cads&include_adult=false&sort_by=popularity.desc&page=1", { headers }),
      fetch(base + "/movie/27205/watch/providers", { headers }),
      fetch(base + "/movie/27205/credits", { headers }),
      fetch(base + "/genre/movie/list?language=en-US", { headers })
    ]);
    const [m,p,c,g] = await Promise.all([movie.json(),providers.json(),credits.json(),genres.json()]);
    const us=p.results?.US||{};
    return res.status(200).json({
      movie_catalog_status:movie.status, movie_count:m.results?.length||0, first_title:m.results?.[0]?.title||null,
      providers_status:providers.status, free_providers:(us.free||[]).map(x=>x.provider_name), ad_providers:(us.ads||[]).map(x=>x.provider_name), watch_page:us.link||null,
      credits_status:credits.status, director:(c.crew||[]).find(x=>x.job==="Director")?.name||null,
      genres_status:genres.status, genre_count:g.genres?.length||0
    });
  } catch (error) { return res.status(502).json({ error: "Worker integration test failed." }); }
};