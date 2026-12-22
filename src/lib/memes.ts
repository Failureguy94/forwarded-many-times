import manifest from "../../public/memes/manifest.json";
import type { Meme } from "./types";

/**
 * Meme templates, read from public/memes/manifest.json. The AI only picks a
 * template and writes the caption, so memes are endless without generating images.
 * To add one: put the picture in public/memes, add a manifest entry, rebuild.
 */
export interface MemeTemplate {
  id: string;
  filename: string;
  title: string;
  /** Describes the picture, for screen readers and for the AI choosing a template. */
  alt: string;
  tags: string[];
  /** "panels" = captions go in two boxes on the right half. Default: top and bottom. */
  layout?: string;
}

/** Always in the repo. Shown if another template's picture fails to load. */
export const FALLBACK_MEME = "uncle-glass";

// next.config.ts lists the files that exist at build time, so the game never offers a missing picture.
const files = new Set((process.env.MEME_FILES ?? "").split(","));

export const MEME_TEMPLATES: Record<string, MemeTemplate> = Object.fromEntries(
  (manifest as MemeTemplate[]).filter((m) => files.has(m.filename)).map((m) => [m.id, m]),
);

type When = "debunk" | "scammed" | "wrong";
const BANK: Record<When, Meme[]> = {
  debunk: [
    { template: "uncle-glass", top: "Looking for the source", bottom: "Still looking since 2016" },
    { template: "wa-graduate", top: "PhD from", bottom: "WhatsApp University" },
    { template: "no-yes", top: "Checking if it's true", bottom: "Forwarding to 10 groups" },
    { template: "bua-sideeye", top: "Source?", bottom: "\"Trust me beta\"" },
    { template: "ducreux", top: "Thou hast forwarded", bottom: "without reading" },
    { template: "yawning", top: "This forward again?", bottom: "I was in 6th standard" },
    { template: "thinker", top: "If it was real", bottom: "why is it only on WhatsApp" },
    { template: "nani-detective", top: "Forward to 10 people?", bottom: "Case closed. Fake." },
    { template: "papa-phone", top: "Forwarded many times", bottom: "Read zero times" },
    { template: "pearl", top: "Me after reading", bottom: "the third \"URGENT\"" },
  ],
  scammed: [
    { template: "empty-wallet", top: "Fact-checks the whole family", bottom: "Pays the scammer himself" },
    { template: "rohan-laugh", top: "Bro said \"check the source\"", bottom: "and then paid the source" },
    { template: "no-yes", top: "Listening to own advice", bottom: "Submitting the form" },
    { template: "desperate", top: "When the certificate", bottom: "costs more than the course" },
    { template: "nani-detective", top: "Even Nani saw it", bottom: "Nani has cataract" },
    { template: "wa-graduate", top: "Admission confirmed", bottom: "Batch topper: Chintu" },
    { template: "ducreux", top: "Thou fact-checkest others", bottom: "yet clicked the link" },
    { template: "pearl", top: "\"Refundable\"", bottom: "They said it was refundable" },
    { template: "thinker", top: "Why did I", bottom: "press submit" },
    { template: "bua-sideeye", top: "So the expert", bottom: "got scammed?" },
  ],
  wrong: [
    { template: "rohan-laugh", top: "Fact-checked", bottom: "an actual fact" },
    { template: "bua-sideeye", top: "It was TRUE", bottom: "Read before you reply" },
    { template: "ducreux", top: "Thou hast debunked", bottom: "the truth itself" },
  ],
};

export function bankMeme(when: When): Meme {
  const l = BANK[when];
  return l[Math.floor(Math.random() * l.length)];
}

export const memeMenu = () =>
  Object.values(MEME_TEMPLATES)
    .map((t) => `${t.id}: ${t.alt} [${t.tags.join(", ")}]`)
    .join("\n");

/** Accept an AI meme only if the template exists and the captions fit on the picture. */
export function validateMeme(raw: unknown): Meme | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.template !== "string" || !Object.hasOwn(MEME_TEMPLATES, r.template)) return null;
  if (typeof r.top !== "string" || typeof r.bottom !== "string") return null;
  const top = r.top.trim();
  const bottom = r.bottom.trim();
  if (!top || !bottom || top.length > 60 || bottom.length > 60) return null;
  return { template: r.template, top, bottom };
}
