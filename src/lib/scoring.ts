import type { Forward, Tone, Verdict } from "./types";

const DEBUNK: Tone[] = ["polite", "savage", "meme", "links", "call"];

/**
 * Score one round. Two meters:
 *  ☣️ misinfo (0-100, game over at 100) — goes up when fakes spread
 *  ❤️ harmony (0-100, game over at 0)   — goes down when you're rude or wrong
 * `pressure` grows in Endless mode so fakes spread faster over time.
 */
export function scoreRound(f: Forward, tapped: Set<number>, tone: Tone, pressure = 0): Verdict {
  const flagIdx = f.chunks.map((c, i) => (c.flag ? i : -1)).filter((i) => i >= 0);
  const total = flagIdx.length;
  const found = flagIdx.filter((i) => tapped.has(i)).length;
  const wrong = [...tapped].filter((i) => !flagIdx.includes(i)).length;
  const missed = flagIdx.filter((i) => !tapped.has(i)).map((i) => f.chunks[i].flag as string);
  const isDebunk = DEBUNK.includes(tone);

  let dM = 0;
  let dH = 0;
  let correctCall: boolean;

  if (f.isFake) {
    const acc = total ? Math.max(0, Math.min(1, (found - 0.5 * wrong) / total)) : 0;
    correctCall = isDebunk;
    switch (tone) {
      case "polite":
        dM = Math.round(8 - 22 * acc);
        dH = acc >= 0.5 ? 4 : -4;
        break;
      case "savage":
        dM = Math.round(8 - 28 * acc);
        dH = -14;
        break;
      case "meme":
        dM = Math.round(8 - 14 * acc);
        dH = -3;
        break;
      case "links":
        dM = Math.round(4 - 10 * acc);
        dH = -2;
        break;
      case "call":
        dM = -18;
        dH = 14;
        break;
      case "like":
        dM = 18;
        dH = 2;
        break;
      case "ignore":
        dM = 12;
        dH = 0;
        break;
    }
    if (!isDebunk) dM += pressure;
  } else {
    correctCall = tone === "like" || tone === "ignore";
    if (tone === "like") {
      dH = 5;
      dM = -3;
    } else if (tone === "ignore") {
      dH = -1;
    } else {
      dH = tone === "savage" ? -16 : -9;
      dM = 8; // you lose credibility; your next debunk is trusted less
    }
    dH -= wrong * 2;
  }

  const points = Math.max(0, found * 10 - wrong * 5 + (correctCall ? 20 : 0) + (tone === "call" ? 30 : 0));
  const perfect = f.isFake ? correctCall && found === total && wrong === 0 && tone !== "savage" : tone === "like" && wrong === 0;
  const grade: Verdict["grade"] = perfect ? "perfect" : correctCall ? "ok" : "bad";

  return {
    isFake: f.isFake,
    found,
    total,
    wrong,
    correctCall,
    points,
    dMisinfo: dM,
    dHarmony: dH,
    grade,
    explanation: f.explanation,
    missed,
  };
}

export const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Deterministic PRNG for the Daily challenge (same forwards for everyone). */
export function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function todaySeed(): { seed: number; label: string } {
  const d = new Date();
  const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return { seed: h >>> 0, label };
}
