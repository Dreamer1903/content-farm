"""Synthesize speech with edge-tts and emit word timings as JSON.

Usage: python3 edge_tts_words.py <text_file> <voice> <rate> <out_mp3> <out_json>
"""
import asyncio
import json
import sys

import edge_tts


async def main() -> None:
    text_file, voice, rate, out_mp3, out_json = sys.argv[1:6]
    with open(text_file, encoding="utf-8") as f:
        text = f.read()
    communicate = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(out_mp3, "wb") as audio:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 10_000  # 100ns ticks -> ms
                words.append(
                    {"text": chunk["text"], "startMs": start, "endMs": start + chunk["duration"] / 10_000}
                )
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False)


asyncio.run(main())
