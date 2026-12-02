import fs from "node:fs";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const env = (name: string, fallback = ""): string => process.env[name]?.trim() || fallback;

/** Accept either a bare voice ID or a pasted ElevenLabs link that ends with it. */
const voiceId = (value: string): string => value.split(/[?#]/)[0].replace(/\/+$/, "").split("/").at(-1) ?? value;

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
    elevenlabsKey: env("ELEVENLABS_API_KEY"), // env() trims stray spaces/newlines
    elevenlabsVoice: voiceId(env("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB")),
    /** Most realistic first; the second is used if the first can't return word timings. */
    elevenlabsModels: env("ELEVENLABS_MODELS", "eleven_v4,eleven_multilingual_v2")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    /** Speech speed, 0.7–1.2. Shorts work better slightly faster than default. */
    elevenlabsSpeed: Number(env("ELEVENLABS_SPEED", "1.08")),
    python: env("PYTHON_BIN", "python3"),
  },

  music: {
    enabled: env("MUSIC", "true") === "true",
    /** Background music loudness under the voice, 0–1. */
    volume: Number(env("MUSIC_VOLUME", "0.08")),
    /** Generate new tracks until each mood has this many, then reuse them. */
    tracksPerMood: Number(env("MUSIC_TRACKS_PER_MOOD", "3")),
    model: env("ELEVENLABS_MUSIC_MODEL", "music_v2_5"),
  },

  telegram: {
    botToken: env("TELEGRAM_BOT_TOKEN"),
    /** @channel_username for a public channel, or the numeric -100… id for a private one. */
    chatId: env("TELEGRAM_CHAT_ID"),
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
