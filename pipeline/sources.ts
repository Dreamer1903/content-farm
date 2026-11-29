import { XMLParser } from "fast-xml-parser";
import { config } from "./config";
import { normalizeUrl } from "./state";

export type Candidate = {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  text: string;
};

const UA = "Mozilla/5.0 (compatible; content-farm/1.0)";
const MAX_TEXT = 3500;
const MAX_AGE_MS = 5 * 24 * 3600 * 1000;

async function fetchText(url: string, timeoutMs = 10_000): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

async function fromRss(feedUrl: string): Promise<Omit<Candidate, "id">[]> {
  const xml = await fetchText(feedUrl);
  const parser = new XMLParser({ ignoreAttributes: false });
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel;
  const items: any[] = Array.isArray(channel?.item) ? channel.item : channel?.item ? [channel.item] : [];
  const source = String(channel?.title ?? new URL(feedUrl).hostname);
  return items.map((it) => ({
    title: htmlToText(String(it.title ?? "")),
    url: String(it.link ?? ""),
    source,
    publishedAt: new Date(it.pubDate ?? Date.now()).toISOString(),
    text: htmlToText(String(it["content:encoded"] ?? it.description ?? "")).slice(0, MAX_TEXT),
  }));
}

async function fromHackerNews(): Promise<Omit<Candidate, "id">[]> {
  const since = Math.floor((Date.now() - 2 * 24 * 3600 * 1000) / 1000);
  const url = `https://hn.algolia.com/api/v1/search?tags=(story,show_hn)&numericFilters=created_at_i>${since},points>80&hitsPerPage=30`;
  const data = JSON.parse(await fetchText(url)) as { hits: any[] };
  return data.hits
    .filter((h) => h.url)
    .map((h) => ({
      title: String(h.title),
      url: String(h.url),
      source: `Hacker News (${h.points} points)`,
      publishedAt: new Date(h.created_at_i * 1000).toISOString(),
      text: "",
    }));
}

/** Collect fresh startup stories, skipping already-published URLs. */
export async function collectCandidates(publishedUrls: Set<string>): Promise<Candidate[]> {
  const jobs: Promise<Omit<Candidate, "id">[]>[] = config.rssFeeds.map(fromRss);
  if (config.useHackerNews) jobs.push(fromHackerNews());

  const results = await Promise.allSettled(jobs);
  const all: Omit<Candidate, "id">[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") all.push(...r.value);
    else console.warn(`[sources] feed failed: ${r.reason}`);
  }

  const seen = new Set<string>();
  const fresh = all.filter((c) => {
    const key = normalizeUrl(c.url);
    if (!c.url || !c.title || seen.has(key) || publishedUrls.has(key)) return false;
    seen.add(key);
    return Date.now() - new Date(c.publishedAt).getTime() < MAX_AGE_MS;
  });

  // Newest first, then interleave sources so one busy feed doesn't crowd out the rest.
  fresh.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const bySource = new Map<string, Omit<Candidate, "id">[]>();
  for (const c of fresh) {
    const key = c.source.startsWith("Hacker News") ? "hn" : c.source;
    bySource.set(key, [...(bySource.get(key) ?? []), c]);
  }
  const queues = [...bySource.values()];
  const picked: Omit<Candidate, "id">[] = [];
  while (picked.length < config.maxCandidates && queues.some((q) => q.length)) {
    for (const q of queues) if (q.length && picked.length < config.maxCandidates) picked.push(q.shift()!);
  }

  // Fill in article text where the feed only gave a title/teaser.
  await Promise.all(
    picked.map(async (c) => {
      if (c.text.length > 800) return;
      try {
        c.text = htmlToText(await fetchText(c.url)).slice(0, MAX_TEXT);
      } catch {
        /* keep whatever we have */
      }
    }),
  );

  return picked.filter((c) => c.text.length > 200).map((c, i) => ({ ...c, id: `c${i + 1}` }));
}
