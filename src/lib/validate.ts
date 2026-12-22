import { CAST } from "@/lib/story";
import { validateMeme } from "./memes";
import type { CharacterId, Chunk, LinkItem, LinkPage, LinkStep, ReplyResult } from "./types";

/**
 * Puzzle checker. AI-generated forwards are only playable if they pass
 * every rule here; otherwise the game falls back to a curated forward.
 */
export function validateForward(
  raw: unknown,
  wantFake: boolean,
  recentTexts: string[] = [],
  hasLink = false,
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
    if (flag != null && (typeof flag !== "string" || flag.trim().length < 20 || flag.length > 160))
      return { ok: false, reason: "bad flag" };
    chunks.push({ t: chunks.length ? (t.startsWith(" ") ? t : " " + t) : t.trim(), flag: flag ? String(flag).trim() : null });
  }

  const flags = chunks.filter((c) => c.flag).length;
  // With a linked page the message may look clean: the flags are on the page.
  if (wantFake && hasLink && flags > 2) return { ok: false, reason: "link message gives it away" };
  if (wantFake && !hasLink && (flags < 2 || flags > 4)) return { ok: false, reason: `fake needs 2-4 flags, got ${flags}` };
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

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : null);
const LOOKS: LinkPage["look"][] = ["form", "payment", "offer", "kyc"];

/** Rules for a linked page. The .example rule means a generated address can never be a real site. */
export function validateLink(raw: unknown, fake: boolean): { ok: true; link: LinkPage } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason: `link: ${reason}` });
  if (!raw || typeof raw !== "object") return no("missing");
  const r = raw as Record<string, unknown>;
  const org = str(r.org, 60);
  const url = str(r.url, 80)?.replace(/^https?:\/\//i, "").toLowerCase() ?? null;
  if (!org || !url) return no("org or url");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.example(\/[\w\-./]*)?$/.test(url)) return no("url must end in .example");
  if (!LOOKS.includes(r.look as LinkPage["look"])) return no("look");

  const flagOf = (f: unknown): string | null | undefined => {
    if (f == null || f === "") return null;
    if (typeof f !== "string" || f.trim().length < 20 || f.trim().length > 160) return undefined;
    return f.trim();
  };
  const urlFlag = flagOf(r.urlFlag);
  if (urlFlag === undefined) return no("urlFlag");

  if (!Array.isArray(r.steps) || r.steps.length < 1 || r.steps.length > 3) return no("1-3 steps");
  const steps: LinkStep[] = [];
  let total = 0;
  let flagged = 0;
  for (const [i, st] of r.steps.entries()) {
    const o = (st ?? {}) as Record<string, unknown>;
    const title = str(o.title, 70);
    const cta = str(o.cta, 40);
    if (!title || !cta) return no("step title or button");
    if (!Array.isArray(o.items) || o.items.length < 2 || o.items.length > 6) return no("2-6 items per step");
    const items: LinkItem[] = [];
    for (const it of o.items as Record<string, unknown>[]) {
      const t = str(it?.t, 180);
      const flag = flagOf(it?.flag);
      if (!t || flag === undefined || (it.kind !== "info" && it.kind !== "field")) return no("bad item");
      const fill = it.kind === "field" ? (str(it.fill, 60) ?? "Chintu Sharma") : undefined;
      items.push({ kind: it.kind, t, fill, flag });
      total++;
      if (flag) flagged++;
    }
    steps.push({ later: i > 0 ? (str(o.later, 260) ?? undefined) : undefined, title, items, cta });
  }
  const clues = flagged + (urlFlag ? 1 : 0); // a suspicious address counts as a clue too
  if (fake && (flagged < 1 || clues < 2 || flagged > 5)) return no(`fake page needs 2-5 flags, got ${clues}`);
  if (fake && flagged > total / 2) return no("at least half the items must be innocent");
  if (!fake && (flagged > 0 || urlFlag)) return no("genuine page must have 0 flags");
  const loss = fake ? str(r.loss, 80) : null;
  if (fake && !loss) return no("loss");
  return {
    ok: true,
    link: { scamId: str(r.scamId, 40) ?? "ai", org, url, urlFlag, look: r.look as LinkPage["look"], loss: loss ?? undefined, steps },
  };
}

const plain = (s: string) => s.replace(/\(.*?\)/g, "").replace(/[^a-z]/gi, "").toLowerCase();

export function validateReply(raw: unknown, allowed: CharacterId[]): Omit<ReplyResult, "source"> | null {
  const REPLY_SENDERS = allowed;
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { playerMessage?: unknown; replies?: unknown; meme?: unknown };
  if (typeof r.playerMessage !== "string" || r.playerMessage.length > 280) return null;
  if (!Array.isArray(r.replies) || r.replies.length < 1 || r.replies.length > 3) return null;
  const replies: ReplyResult["replies"] = [];
  for (const x of r.replies) {
    const name = (x as { from?: unknown })?.from;
    const text = (x as { text?: unknown })?.text;
    // Models often write "Papa" or "Mama Ji" instead of the ids papa / mamaJi.
    const from = typeof name === "string" ? REPLY_SENDERS.find((id) => plain(id) === plain(name) || plain(CAST[id].name) === plain(name)) : undefined;
    if (!from) return null;
    if (typeof text !== "string" || !text.trim() || text.length > 240) return null;
    replies.push({ from, text: text.trim() });
  }
  return { playerMessage: r.playerMessage.trim(), replies, meme: validateMeme(r.meme) ?? undefined };
}
