import fs from "node:fs";

const STATE_FILE = "data/state.json";

export type PublishedItem = {
  url: string;
  title: string;
  date: string;
  videoId?: string;
  telegramMessageId?: number;
};

type State = { published: PublishedItem[] };

export function loadState(): State {
  if (!fs.existsSync(STATE_FILE)) return { published: [] };
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as State;
}

export function saveState(state: State): void {
  fs.mkdirSync("data", { recursive: true });
  // Keep the file small: only the last 500 items matter for dedup.
  state.published = state.published.slice(-500);
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) if (key.startsWith("utm_")) u.searchParams.delete(key);
    return u.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}
