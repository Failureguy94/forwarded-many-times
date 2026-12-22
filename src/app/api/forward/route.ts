import { allowAI, clientIp, llmJSON } from "@/lib/llm";
import { CAST, DAYS, groupById } from "@/lib/story";
import { curatedForDay, curatedForGroup, playablePool } from "@/lib/forwards";
import { validateForward } from "@/lib/validate";
import type { CharacterId, Forward, GroupId } from "@/lib/types";

const BATCH = 3;
const POOL_MAX = 40;

const SYSTEM = `You write WhatsApp forwards for "Forwarded Many Times", a comedic but educational browser game set in an Indian family WhatsApp group.
The player must spot red flags in fake forwards and leave real ones alone.
Rules:
- Sound exactly like a real Indian family forward: Hinglish touches, emojis, CAPS, "!!", "🙏".
- Never name real politicians, political parties, religions or communities; no hate. Never accuse real brands.
- Fake forwards contain 2-4 specific red-flag chunks (vague sources, fake authority, urgency, chain-letter bait, impossible claims, pay-first, conspiracy hooks). Each flag's reason is a full sentence of 8-20 words that teaches WHY it's suspicious, e.g. "Real prizes never ask you to pay a fee before you receive them." Never a one-word label.
- Fake forwards must also contain at least one innocent chunk with no flag.
- Real forwards are genuinely true or harmless and contain NO flags. They should still look like forwards (so players can't just guess).
- Split each message into 3-6 chunks (phrases/sentences). Each forward under 450 characters. All forwards in a batch must be on different topics.
- Output ONLY JSON: {"forwards": [{"isFake": boolean, "chunks": [{"t": string, "flag": string|null}], "explanation": string}]}
- "explanation": 1-2 sentences shown after the round explaining why it's fake/real.`;

/**
 * Shared pool of validated AI forwards, per day theme. Lives as long as the
 * server instance stays warm, so many players share one generation call.
 */
const g = globalThis as unknown as { __fwdPool?: Map<string, Forward[]> };
const pool: Map<string, Forward[]> = (g.__fwdPool ??= new Map());

function fromPool(day: string, exclude: string[], wantFake: boolean): Forward | undefined {
  const list = (pool.get(day) ?? []).filter((f) => !exclude.includes(f.id));
  if (!list.length) return undefined;
  const pref = list.filter((f) => f.isFake === wantFake);
  const pickFrom = pref.length ? pref : list;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

type Spec = { key: string; theme: string; senders: CharacterId[] };

async function generateBatch(spec: Spec, recent: string[]): Promise<{ added: number; provider?: string }> {
  const dayCfg = spec;
  const dayNum = spec.key;
  // Mix of fakes and reals so players can't just debunk everything (~2 fake : 1 real)
  const pattern = Array.from({ length: BATCH }, (_, i) => (i === 0 ? true : Math.random() < 0.6));
  const senders = pattern.map(() => dayCfg.senders[Math.floor(Math.random() * dayCfg.senders.length)]);
  const existing = (pool.get(dayNum) ?? []).map((f) => f.chunks.map((c) => c.t).join(""));
  const avoid = [...recent, ...existing].slice(-12);

  const user = `Theme: ${dayCfg.theme}.
Write ${BATCH} forwards, in this order:
${pattern.map((fake, i) => `${i + 1}. ${fake ? "FAKE (2-4 red flags)" : "REAL / harmless (zero flags)"} — sent by ${CAST[senders[i]].persona}`).join("\n")}
Do not repeat these existing forwards:\n${avoid.map((r) => "- " + r.slice(0, 120)).join("\n") || "(none)"}`;

  const out = await llmJSON<{ forwards?: unknown[] }>(SYSTEM, user, { tier: "big", temperature: 0.95, maxTokens: 1400, timeoutMs: 20000 });
  if (!out || !Array.isArray(out.data?.forwards)) return { added: 0 };

  const list = pool.get(dayNum) ?? [];
  let added = 0;
  out.data.forwards.slice(0, BATCH).forEach((raw, i) => {
    const isFake = (raw as { isFake?: unknown })?.isFake;
    if (typeof isFake !== "boolean") return;
    const v = validateForward(raw, isFake, [...avoid, ...list.map((f) => f.chunks.map((c) => c.t).join(""))]);
    if (!v.ok) {
      console.warn("[forward] rejected AI puzzle:", v.reason);
      return;
    }
    list.push({
      id: `ai-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      sender: senders[i] ?? dayCfg.senders[0],
      isFake,
      chunks: v.chunks,
      explanation: v.explanation,
      source: "ai",
    });
    added++;
  });
  pool.set(dayNum, list.slice(-POOL_MAX));
  return { added, provider: out.provider };
}

export async function POST(req: Request) {
  let body: { day?: number; group?: GroupId; wantFake?: boolean; recent?: string[]; exclude?: string[] } = {};
  try {
    body = await req.json();
  } catch {}

  const wantFake = body.wantFake ?? Math.random() < 0.7;
  const recent = (body.recent ?? []).slice(-8).map((s) => String(s).slice(0, 400));
  const exclude = (body.exclude ?? []).map(String);

  // Explore mode groups (society / college / office) have their own theme & cast.
  let spec: Spec;
  let curated: () => Forward[];
  if (body.group && body.group !== "family") {
    const grp = groupById(body.group);
    spec = { key: `g:${grp.id}`, theme: grp.theme, senders: grp.senders };
    curated = () => curatedForGroup(grp.id, exclude);
  } else {
    const dayCfg = DAYS.find((d) => d.day === body.day && d.day <= 5) ?? DAYS[Math.floor(Math.random() * 5)];
    spec = { key: `d:${dayCfg.day}`, theme: dayCfg.theme, senders: dayCfg.senders };
    curated = () => curatedForDay(dayCfg.day, exclude);
  }

  // 1) Serve from the shared pool — no AI call.
  let fwd = fromPool(spec.key, exclude, wantFake);
  if (fwd) return Response.json({ forward: fwd, provider: "pool" });

  // 2) One AI call generates a batch of 3 for everyone.
  if (allowAI(clientIp(req))) {
    const { provider } = await generateBatch(spec, recent);
    fwd = fromPool(spec.key, exclude, wantFake);
    if (fwd) return Response.json({ forward: fwd, provider });
  }

  // 3) Curated fallback — the game always works.
  let list = curated();
  if (!list.length) list = playablePool().filter((f) => !exclude.includes(f.id));
  if (!list.length) list = playablePool();
  const pref = list.filter((f) => f.isFake === wantFake);
  const pickFrom = pref.length ? pref : list;
  return Response.json({ forward: pickFrom[Math.floor(Math.random() * pickFrom.length)], provider: "curated" });
}
