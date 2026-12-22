import type { CharacterId, Chunk, ReplyResult } from "./types";

/**
 * Puzzle checker. AI-generated forwards are only playable if they pass
 * every rule here; otherwise the game falls back to a curated forward.
 */
export function validateForward(
  raw: unknown,
  wantFake: boolean,
  recentTexts: string[] = [],
): { ok: true; chunks: Chunk[]; explanation: string } | { ok: false; reason: string } {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const r = raw as { isFake?: unknown; chunks?: unknown; explanation?: unknown };

  if (r.isFake !== wantFake) return { ok: false, reason: "isFake mismatch" };
  if (!Array.isArray(r.chunks)) return { ok: false, reason: "chunks not array" };
  if (r.chunks.length < 2 || r.chunks.length > 8) return { ok: false, reason: "chunk count" };

  const chunks: Chunk[] = [];
  for (const c of r.chunks) {
    if (!c || typeof c !== "object") return { ok: false, reason: "bad chunk" };
    const t = (c as { t?: unknown }).t;
    const flag = (c as { flag?: unknown }).flag;
    if (typeof t !== "string" || !t.trim() || t.length > 220) return { ok: false, reason: "bad chunk text" };
    if (flag != null && (typeof flag !== "string" || !flag.trim() || flag.length > 160))
      return { ok: false, reason: "bad flag" };
    chunks.push({ t: chunks.length ? (t.startsWith(" ") ? t : " " + t) : t.trim(), flag: flag ? String(flag).trim() : null });
  }

  const flags = chunks.filter((c) => c.flag).length;
  if (wantFake && (flags < 2 || flags > 4)) return { ok: false, reason: `fake needs 2-4 flags, got ${flags}` };
  if (!wantFake && flags !== 0) return { ok: false, reason: "real forward must have 0 flags" };
  if (wantFake && flags === chunks.length) return { ok: false, reason: "every chunk flagged — no skill needed" };

  const full = chunks.map((c) => c.t).join("");
  if (full.length < 60 || full.length > 650) return { ok: false, reason: "length" };

  if (typeof r.explanation !== "string" || !r.explanation.trim() || r.explanation.length > 320)
    return { ok: false, reason: "explanation" };

  // Novelty: reject near-duplicates of recently seen forwards.
  const words = new Set(full.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  for (const prev of recentTexts) {
    const pw = prev.toLowerCase().match(/[a-z]{4,}/g) ?? [];
    if (!pw.length || !words.size) continue;
    const overlap = pw.filter((w) => words.has(w)).length / Math.min(pw.length, words.size);
    if (overlap > 0.6) return { ok: false, reason: "too similar to a recent forward" };
  }

  return { ok: true, chunks, explanation: r.explanation.trim() };
}

const REPLY_SENDERS: CharacterId[] = ["badePapa", "pinkyBua", "mamaJi", "papa", "mummy", "rohan", "nani"];

export function validateReply(raw: unknown): Omit<ReplyResult, "source"> | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { playerMessage?: unknown; replies?: unknown };
  if (typeof r.playerMessage !== "string" || r.playerMessage.length > 280) return null;
  if (!Array.isArray(r.replies) || r.replies.length < 1 || r.replies.length > 3) return null;
  const replies: ReplyResult["replies"] = [];
  for (const x of r.replies) {
    const from = (x as { from?: unknown })?.from;
    const text = (x as { text?: unknown })?.text;
    if (typeof from !== "string" || !REPLY_SENDERS.includes(from as CharacterId)) return null;
    if (typeof text !== "string" || !text.trim() || text.length > 240) return null;
    replies.push({ from: from as CharacterId, text: text.trim() });
  }
  return { playerMessage: r.playerMessage.trim(), replies };
}
