import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function telegramEnabled(): boolean {
  return Boolean(config.telegram.botToken && config.telegram.chatId);
}

/** Telegram caption: bold title, description, source link, hashtags. Max 1024 chars. */
export function buildTelegramCaption(opts: { title: string; description: string; sourceUrl: string; tags: string[] }): string {
  const tags = opts.tags
    .filter((t) => t.toLowerCase() !== "shorts")
    .map((t) => `#${t}`)
    .join(" ");
  // The YouTube description ends with "Источник: <name>." — the link below replaces it.
  const description = opts.description.replace(/\s*Источник:[^\n]*$/i, "").trim();
  const tail = `\n\n<a href="${escapeHtml(opts.sourceUrl)}">Источник</a>${tags ? `\n${escapeHtml(tags)}` : ""}`;
  const head = `<b>${escapeHtml(opts.title)}</b>\n\n`;
  const room = 1024 - head.length - tail.length;
  const body = description.length > room ? description.slice(0, room - 1).trimEnd() + "…" : description;
  return head + escapeHtml(body) + tail;
}

export async function sendToTelegram(opts: {
  file: string;
  caption: string;
  durationSec: number;
}): Promise<number> {
  const form = new FormData();
  form.set("chat_id", config.telegram.chatId);
  form.set("caption", opts.caption);
  form.set("parse_mode", "HTML");
  form.set("supports_streaming", "true");
  form.set("width", "1080");
  form.set("height", "1920");
  form.set("duration", String(Math.round(opts.durationSec)));
  form.set("video", await fs.openAsBlob(opts.file, { type: "video/mp4" }), path.basename(opts.file));

  const res = await fetch(`https://api.telegram.org/bot${config.telegram.botToken}/sendVideo`, {
    method: "POST",
    body: form,
  });
  const data = (await res.json()) as { ok: boolean; description?: string; result?: { message_id: number } };
  if (!data.ok || !data.result) throw new Error(`Telegram: ${data.description ?? res.status}`);
  return data.result.message_id;
}
