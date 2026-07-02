export default async function handler(req, res) {
  const apiKey = process.env.GNEWS_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'GNEWS_API_KEY is not configured on the server' });
  }

  try {
    const searchParams = new URLSearchParams(req.query);
    searchParams.set('apikey', apiKey);
    
    const response = await fetch(`https://gnews.io/api/v4/search?${searchParams.toString()}`);
    const data = await response.json();
    
    res.status(response.status).json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch news from GNews' });
  }
}
