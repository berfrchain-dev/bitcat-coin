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
    res.setHeader('Cache-Control', 'public, max-age=20');
    res.status(200).json(data);
  } catch (err) {
    res.status(502).json({ error: 'fetch_failed' });
  }
};
