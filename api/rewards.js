/**
 * GET /api/rewards
 *
 * Same-origin proxy for the launchpad's holder-rewards statistics. The browser
 * never calls the third-party origin directly, which avoids CORS and leaves a
 * single place to add caching or a fallback.
 *
 * Responses:
 *   200  { live: false }               before launch, while MINT is empty
 *   200  upstream JSON, passed through unchanged (see docs/ARCHITECTURE.md)
 *   502  { error: 'upstream_error' }  upstream answered with a non-2xx status
 *   502  { error: 'fetch_failed' }    network error or invalid JSON
 *
 * Requires Node.js 18+ for the global fetch.
 */

// $BITCAT token mint. Empty until launch: the endpoint then answers
// { live: false }, the page shows its pre-launch notice, and nothing calls the
// upstream. Set it in the same change that publishes the contract address in
// index.html (see "Publishing the token address" in docs/CONTENT.md).
const MINT = '';
const UPSTREAM = 'https://www.stonkfun.xyz/api/rewards';

module.exports = async (req, res) => {
  if (!MINT) {
    // Static answer, so the CDN may keep it (s-maxage). A new deployment purges it.
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
    res.status(200).json({ live: false });
    return;
  }
  try {
    const upstreamRes = await fetch(`${UPSTREAM}?mint=${encodeURIComponent(MINT)}`);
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
