import { llmJSON } from "@/lib/llm";
import { CAST, DAYS } from "@/lib/story";
import { curatedForDay, playablePool } from "@/lib/forwards";
import { validateForward } from "@/lib/validate";
import type { CharacterId, Forward } from "@/lib/types";

const SYSTEM = `You write WhatsApp forwards for "Forwarded Many Times", a comedic but educational browser game set in an Indian family WhatsApp group.
The player must spot red flags in fake forwards and leave real ones alone.
Rules:
- Sound exactly like a real Indian family forward: Hinglish touches, emojis, CAPS, "!!", "🙏".
- Never name real politicians, political parties, religions or communities; no hate. Never accuse real brands.
- Fake forwards contain 2-4 specific red-flag chunks (vague sources, fake authority, urgency, chain-letter bait, impossible claims, pay-first, conspiracy hooks). Each flag gets a one-line reason a player can learn from.
- Fake forwards must also contain at least one innocent chunk with no flag.
- Real forwards are genuinely true or harmless and contain NO flags. They should still look like forwards (so players can't just guess).
- Split the message into 3-6 chunks. Each chunk is a phrase or sentence. Total under 450 characters.
- Output ONLY JSON: {"isFake": boolean, "chunks": [{"t": string, "flag": string|null}], "explanation": string}
- "explanation": 1-2 sentences shown after the round explaining why it's fake/real.`;

export async function POST(req: Request) {
  let body: { day?: number; sender?: CharacterId; wantFake?: boolean; recent?: string[]; exclude?: string[] } = {};
  try {
    body = await req.json();
  } catch {}

  const dayCfg = DAYS.find((d) => d.day === body.day) ?? DAYS[Math.floor(Math.random() * 5)];
  const sender: CharacterId =
    body.sender && dayCfg.senders.includes(body.sender)
      ? body.sender
      : dayCfg.senders[Math.floor(Math.random() * dayCfg.senders.length)];
  const wantFake = body.wantFake ?? Math.random() < 0.7;
  const recent = (body.recent ?? []).slice(-8).map((s) => String(s).slice(0, 400));
  const exclude = body.exclude ?? [];

  const user = `Theme for today: ${dayCfg.theme}.
Sender: ${CAST[sender].persona}
Write ONE ${wantFake ? "FAKE (2-4 red flags)" : "REAL / harmless (zero flags)"} forward this person would send.
Do not repeat these recent forwards:\n${recent.map((r) => "- " + r.slice(0, 140)).join("\n") || "(none)"}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await llmJSON(SYSTEM, user, { temperature: 0.95 });
    if (!out) break; // no provider / provider down → fallback
    const v = validateForward(out.data, wantFake, recent);
    if (v.ok) {
      const fwd: Forward = {
        id: `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        isFake: wantFake,
        chunks: v.chunks,
        explanation: v.explanation,
        source: "ai",
      };
      return Response.json({ forward: fwd, provider: out.provider });
    }
    console.warn("[forward] rejected AI puzzle:", v.reason);
  }

  // Fallback: curated forward for this day (or anything playable).
  let pool = curatedForDay(dayCfg.day, exclude).filter((f) => f.id !== "d6-bp");
  if (!pool.length) pool = playablePool().filter((f) => !exclude.includes(f.id));
  if (!pool.length) pool = playablePool();
  const preferred = pool.filter((f) => f.isFake === wantFake);
  const list = preferred.length ? preferred : pool;
  const fwd = list[Math.floor(Math.random() * list.length)];
  return Response.json({ forward: fwd, provider: "curated" });
}
