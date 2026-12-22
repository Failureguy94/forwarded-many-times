import "server-only";

/**
 * Minimal JSON-mode LLM client. Tries Groq first (fast, free tier),
 * then Gemini via its OpenAI-compatible endpoint. Returns null if
 * no provider is configured or all fail — callers must fall back.
 */
type Provider = { name: string; url: string; key?: string; model: string };

function providers(): Provider[] {
  return [
    {
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    },
    {
      name: "gemini",
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      key: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    },
  ].filter((p) => !!p.key);
}

export async function llmJSON<T = unknown>(
  system: string,
  user: string,
  opts: { temperature?: number; timeoutMs?: number } = {},
): Promise<{ data: T; provider: string } | null> {
  for (const p of providers()) {
    try {
      const res = await fetch(p.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
        body: JSON.stringify({
          model: p.model,
          temperature: opts.temperature ?? 0.9,
          max_tokens: 700,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 9000),
      });
      if (!res.ok) {
        console.warn(`[llm] ${p.name} HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      const content: string | undefined = json?.choices?.[0]?.message?.content;
      if (!content) continue;
      const cleaned = content.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
      return { data: JSON.parse(cleaned) as T, provider: p.name };
    } catch (e) {
      console.warn(`[llm] ${p.name} failed:`, (e as Error).message);
    }
  }
  return null;
}

export function aiConfigured(): boolean {
  return providers().length > 0;
}
