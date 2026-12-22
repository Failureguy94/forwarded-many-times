import "server-only";

/**
 * Minimal JSON-mode LLM client, built to be frugal with free tiers.
 *  - tier "big":   puzzle generation (quality matters)  → GROQ_MODEL
 *  - tier "small": short in-character replies           → GROQ_SMALL_MODEL (separate Groq quota)
 * Falls back to Gemini (OpenAI-compatible endpoint), then returns null so
 * callers use curated / scripted content. A soft budget guard stops AI calls
 * before free-tier limits are hit.
 */
type Tier = "big" | "small";
type Provider = { name: string; url: string; key?: string; model: string; extra?: Record<string, unknown> };

function providers(tier: Tier): Provider[] {
  const list: Provider[] = [
    {
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model:
        tier === "big"
          ? process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
          : process.env.GROQ_SMALL_MODEL || "llama-3.1-8b-instant",
    },
    // Gemini: fast lite models with thinking off (thinking models are far too slow
    // for a chat game). A second model is a backup when the first is overloaded (503).
    ...[
      tier === "big" ? process.env.GEMINI_MODEL || "gemini-3.1-flash-lite" : process.env.GEMINI_SMALL_MODEL || "gemini-3.1-flash-lite",
      process.env.GEMINI_BACKUP_MODEL || "gemini-flash-lite-latest",
    ].map((model) => ({
      name: "gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key: process.env.GEMINI_API_KEY,
      model,
      extra: { reasoning_effort: "none" } as Record<string, unknown>,
    })),
  ];
  return list.filter((p, i) => !!p.key && list.findIndex((q) => q.name === p.name && q.model === p.model) === i);
}

// ───────── budget guard (per warm server instance) ─────────
const DAILY_CAP = Number(process.env.AI_DAILY_CAP || 600);
const PER_IP_PER_10MIN = Number(process.env.AI_PER_IP_10MIN || 25);
let dayKey = "";
let dayCount = 0;
const ipHits = new Map<string, number[]>();

export function allowAI(ip: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayKey) {
    dayKey = today;
    dayCount = 0;
    ipHits.clear();
  }
  if (dayCount >= DAILY_CAP) return false;
  const now = Date.now();
  const hits = (ipHits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= PER_IP_PER_10MIN) {
    ipHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  dayCount++;
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

// Back off from a provider for a minute after it rate-limits us.
const cooldownUntil = new Map<string, number>();

export async function llmJSON<T = unknown>(
  system: string,
  user: string,
  opts: { tier?: Tier; temperature?: number; timeoutMs?: number; maxTokens?: number } = {},
): Promise<{ data: T; provider: string } | null> {
  for (const p of providers(opts.tier ?? "big")) {
    if ((cooldownUntil.get(p.name + p.model) ?? 0) > Date.now()) continue;
    try {
      const res = await fetch(p.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
        body: JSON.stringify({
          model: p.model,
          temperature: opts.temperature ?? 0.9,
          max_tokens: opts.maxTokens ?? 500,
          response_format: { type: "json_object" },
          ...p.extra,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 9000),
      });
      if (res.status === 429 || res.status === 503) {
        // 429 = our quota, 503 = provider overloaded. Back off, try the next provider.
        cooldownUntil.set(p.name + p.model, Date.now() + (res.status === 429 ? 60_000 : 20_000));
        console.warn(`[llm] ${p.name}/${p.model} HTTP ${res.status}, cooling down`);
        continue;
      }
      if (!res.ok) {
        console.warn(`[llm] ${p.name} HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      const content: string | undefined = json?.choices?.[0]?.message?.content;
      if (!content) continue;
      const cleaned = content.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
      return { data: JSON.parse(cleaned) as T, provider: `${p.name}/${p.model}` };
    } catch (e) {
      console.warn(`[llm] ${p.name} failed:`, (e as Error).message);
    }
  }
  return null;
}
