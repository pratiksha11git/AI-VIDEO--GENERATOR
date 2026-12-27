// api/generate.js
// Vercel Serverless Function for AI Video Generator
// Keeps your API key secret on the server and enforces a 2 videos/week limit per user/IP.

const WEEKLY_LIMIT = 2;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// In-memory store resets if Vercel sleeps the function.
// Connect Vercel KV or Upstash Redis later for permanent tracking across all visitors.
const usageStore = new Map();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  try {
    const { prompt, style, ratio } = req.body || {};

    if (!prompt || prompt.trim().length === 0) {
      return res.status(400).json({ error: "Please enter a video prompt." });
    }

    const userIp =
      (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
      req.socket?.remoteAddress ||
      "anonymous";

    const now = Date.now();
    const record = usageStore.get(userIp) || { count: 0, resetAt: now + WEEK_MS };

    if (now > record.resetAt) {
      record.count = 0;
      record.resetAt = now + WEEK_MS;
    }

    if (record.count >= WEEKLY_LIMIT) {
      const daysLeft = Math.ceil((record.resetAt - now) / (1000 * 60 * 60 * 24));
      return res.status(429).json({
        error: `Weekly limit reached (${WEEKLY_LIMIT} videos/week). Try again in ${daysLeft} day(s).`,
      });
    }

    const apiKey = process.env.VIDEO_API_KEY;
    const providerUrl = process.env.VIDEO_API_URL;

    if (!apiKey || !providerUrl) {
      record.count += 1;
      usageStore.set(userIp, record);

      return res.status(200).json({
        mode: "demo",
        message:
          "Serverless function is connected! Add VIDEO_API_KEY and VIDEO_API_URL in Vercel Environment Variables to generate real MP4 videos.",
        remainingThisWeek: WEEKLY_LIMIT - record.count,
        requestReceived: { prompt: prompt.trim(), style, ratio },
      });
    }

    const apiResponse = await fetch(providerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${apiKey}`,
      },
      body: JSON.stringify({
        prompt: `${style ? style + " style: " : ""}${prompt.trim()}`,
        aspect_ratio: ratio || "9:16",
      }),
    });

    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      return res.status(apiResponse.status).json({
        error: data?.error || data?.message || "Video provider failed to generate.",
      });
    }

    record.count += 1;
    usageStore.set(userIp, record);

    return res.status(200).json({
      mode: "live",
      videoUrl: data?.video?.url || data?.output?.url || data?.video_url || null,
      remainingThisWeek: WEEKLY_LIMIT - record.count,
      raw: data,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Internal server error." });
  }
}
```[cite: 5]

### Quick commit steps
1. Paste the code above into the editor box.
2. Scroll down and click **Commit changes** (confirm in the popup if asked).
3. Wait for Vercel to finish its automatic deployment, then tell me once it's saved so we can wire the `<script>` in `index.html` to `/api/generate`[cite: 2, 5].
