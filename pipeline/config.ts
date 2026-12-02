import fs from "node:fs";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const env = (name: string, fallback = ""): string => process.env[name]?.trim() || fallback;

export const config = {
  /** Language of narration and on-screen text. */
  language: env("CONTENT_LANG", "ru"),
  brand: env("BRAND_NAME", "Стартап за минуту"),
  niche: env("NICHE", "стартапы, венчурные инвестиции, запуски новых продуктов"),

  model: env("CLAUDE_MODEL", "claude-opus-5-5"),

  /** RSS feeds with startup news. Comma-separated. */
  rssFeeds: env(
    "RSS_FEEDS",
    "https://techcrunch.com/category/startups/feed/,https://news.crunchbase.com/feed/",
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  /** Also pull Hacker News stories (Show HN + front page). */
  useHackerNews: env("USE_HN", "true") === "true",
  maxCandidates: Number(env("MAX_CANDIDATES", "15")),

  tts: {
    provider: env("TTS_PROVIDER", process.env.ELEVENLABS_API_KEY ? "elevenlabs" : "edge") as "edge" | "elevenlabs",
    edgeVoice: env("EDGE_VOICE", "ru-RU-SvetlanaNeural"),
    edgeFallbackVoice: env("EDGE_FALLBACK_VOICE", "ru-RU-DmitryNeural"),
    edgeRate: env("EDGE_RATE", "+12%"),
    elevenlabsKey: env("ELEVENLABS_API_KEY"),
    elevenlabsVoice: env("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB"),
    elevenlabsModel: env("ELEVENLABS_MODEL", "eleven_multilingual_v2"),
    python: env("PYTHON_BIN", "python3"),
  },

  youtube: {
    clientId: env("YOUTUBE_CLIENT_ID"),
    clientSecret: env("YOUTUBE_CLIENT_SECRET"),
    refreshToken: env("YOUTUBE_REFRESH_TOKEN"),
    privacy: env("YOUTUBE_PRIVACY", "public") as "public" | "unlisted" | "private",
    /** 28 = Science & Technology */
    categoryId: env("YOUTUBE_CATEGORY_ID", "28"),
    /** Set "true" if videos contain realistic AI-generated people/scenes. */
    containsSyntheticMedia: env("YOUTUBE_SYNTHETIC_MEDIA", "false") === "true",
  },
};
