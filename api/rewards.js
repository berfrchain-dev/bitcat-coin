/**
 * GET /api/rewards
 *
 * Same-origin proxy for the launchpad's holder-rewards statistics. The browser
 * never calls the third-party origin directly, which avoids CORS and leaves a
 * single place to add caching or a fallback.
 *
 * Responses:
 *   200  upstream JSON, passed through unchanged (see docs/ARCHITECTURE.md)
 *   502  { error: 'upstream_error' }  upstream answered with a non-2xx status
 *   502  { error: 'fetch_failed' }    network error or invalid JSON
 *
 * Requires Node.js 18+ for the global fetch.
 */

// $BITCAT token mint. Must match the contract address shown in index.html.
const MINT = 'FJBaZFtrcZqx5zF4Z8kSL7SGq12ptoh6FqcrUbbhkJJi';
const UPSTREAM = `https://www.stonkfun.xyz/api/rewards?mint=${MINT}`;

module.exports = async (req, res) => {
  try {
    const upstreamRes = await fetch(UPSTREAM);
    if (!upstreamRes.ok) {
      res.status(502).json({ error: 'upstream_error' });
      return;
    }
    const data = await upstreamRes.json();
    // Browser-only cache hint: the Vercel CDN caches at the edge only with s-maxage.
    // See "Caching" in docs/ARCHITECTURE.md before changing this.
    res.setHeader('Cache-Control', 'public, max-age=20');
    res.status(200).json(data);
  } catch (err) {
    res.status(502).json({ error: 'fetch_failed' });
  }
};
