import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

export type Mood = "upbeat" | "inspiring" | "tense" | "chill";

const MUSIC_DIR = path.join("public", "music");
const TRACK_LENGTH_MS = 90_000;

const PROMPTS: Record<Mood, string> = {
  upbeat:
    "Upbeat modern tech startup background music, light electronic beat, positive and energetic, steady groove, no vocals, sits under voice narration",
  inspiring:
    "Inspiring cinematic corporate background music, warm piano and soft strings building gently, hopeful, no vocals, sits under voice narration",
  tense:
    "Suspenseful minimal electronic background music, pulsing synth bass, subtle tension, dark but not scary, no vocals, sits under voice narration",
  chill:
    "Chill lo-fi background music, mellow beat, soft keys, relaxed, no vocals, sits under voice narration",
};

async function generateTrack(mood: Mood, file: string): Promise<void> {
  const res = await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128", {
    method: "POST",
    headers: { "xi-api-key": config.tts.elevenlabsKey, "content-type": "application/json" },
    body: JSON.stringify({
      prompt: PROMPTS[mood],
      music_length_ms: TRACK_LENGTH_MS,
      model_id: config.music.model,
      force_instrumental: true,
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs music ${res.status}: ${(await res.text()).slice(0, 300)}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

/**
 * Pick a background track for the mood. Tracks live in public/music/<mood>/ and are
 * committed to the repo, so each one is generated once and reused. You can also drop
 * your own licensed .mp3 files into those folders.
 * Returns a path relative to public/, or "" for no music.
 */
export async function pickMusic(mood: Mood): Promise<string> {
  if (!config.music.enabled) return "";
  const dir = path.join(MUSIC_DIR, mood);
  fs.mkdirSync(dir, { recursive: true });
  const tracks = fs.readdirSync(dir).filter((f) => f.endsWith(".mp3"));

  if (tracks.length < config.music.tracksPerMood && config.tts.elevenlabsKey) {
    const file = path.join(dir, `${mood}-${Date.now()}.mp3`);
    try {
      await generateTrack(mood, file);
      console.log(`[music] generated new ${mood} track`);
      return path.relative("public", file).split(path.sep).join("/");
    } catch (err) {
      console.warn(`[music] generation failed: ${(err as Error).message}`);
    }
  }

  if (tracks.length === 0) {
    console.log("[music] no tracks available, video without music");
    return "";
  }
  const pick = tracks[Math.floor(Math.random() * tracks.length)];
  console.log(`[music] using ${mood}/${pick}`);
  return `music/${mood}/${pick}`;
}
