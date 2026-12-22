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
  /** Or place both captions exactly: [x, y, width, height] in % of the picture. */
  spots?: number[][];
  /** "dark" text for pictures with white caption areas. Default: white with outline. */
  ink?: string;
  /** Longest caption that fits (default 60). */
  max?: number;
  /** Width / height (default 1). */
  ratio?: number;
  /** What each caption should say, so the AI uses the meme the way people really do. */
  how?: string;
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
    { template: "drake-hotline-bling", top: "Checking the source", bottom: "\"A doctor in Singapore said\"" },
    { template: "distracted-boyfriend", top: "Forward to 10 groups", bottom: "Reading it once" },
    { template: "two-buttons-sweating", top: "Fact-check Bua", bottom: "Get birthday cake" },
    { template: "roll-safe", top: "It can't be fake", bottom: "if you never check" },
    { template: "woman-yelling-at-cat", top: "IT CAME IN THE GROUP SO IT IS TRUE", bottom: "source?" },
    { template: "disaster-girl", top: "The family group right now", bottom: "Whoever forwarded this" },
    { template: "sad-waiting", top: "Waiting for the source", bottom: "since 2016" },
    { template: "absolute-cinema", top: "NASA, UNESCO and a doctor", bottom: "all in one forward" },
    { template: "they-dont-know", top: "They don't know", bottom: "this forward is from 2014" },
    { template: "this-is-fine", top: "412 forwards before breakfast", bottom: "This is fine" },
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
    { template: "surprised-pikachu", top: "Pays a stranger ₹1,999", bottom: "Stranger keeps ₹1,999" },
    { template: "hide-the-pain-harold", top: "\"Beta, did the refund come?\"", bottom: "\"Any day now, Papa\"" },
    { template: "sad-waiting", top: "Waiting for my", bottom: "\"refundable\" deposit" },
    { template: "distracted-boyfriend", top: "FREE certificate", bottom: "My own advice" },
    { template: "two-buttons-sweating", top: "Tell Papa", bottom: "Lose phone" },
    { template: "drake-hotline-bling", top: "Listening to my own lectures", bottom: "Clicking the link" },
    { template: "they-dont-know", top: "They don't know", bottom: "the expert got scammed" },
    { template: "this-is-fine", top: "Account balance: ₹0", bottom: "This is fine" },
    { template: "roll-safe", top: "Can't be scammed again", bottom: "if you have no money left" },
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
    { template: "surprised-pikachu", top: "Calls everything fake", bottom: "Something was real" },
    { template: "woman-yelling-at-cat", top: "THIS ONE WAS TRUE, CHINTU", bottom: "my bad" },
    { template: "hide-the-pain-harold", top: "When the forward", bottom: "was actually true" },
    { template: "rohan-laugh", top: "Fact-checked", bottom: "an actual fact" },
    { template: "bua-sideeye", top: "It was TRUE", bottom: "Read before you reply" },
    { template: "ducreux", top: "Thou hast debunked", bottom: "the truth itself" },
  ],
};

export function bankMeme(when: When): Meme {
  const l = BANK[when].filter((m) => MEME_TEMPLATES[m.template]);
  return l[Math.floor(Math.random() * l.length)];
}

/** Templates the AI may choose from, shuffled and without the ones just used, so memes don't repeat. */
export function memeMenu(recent: string[] = []): string {
  const fresh = Object.values(MEME_TEMPLATES).filter((t) => !recent.includes(t.id));
  return fresh
    .map((t) => ({ t, k: Math.random() }))
    .sort((x, y) => x.k - y.k)
    .slice(0, 12)
    .map(({ t }) => `${t.id}: ${t.alt}. ${t.how ?? ""} [${t.tags.join(", ")}] max ${Math.min(t.max ?? 45, 45)} characters per caption`)
    .join("\n");
}

/** Accept an AI meme only if the template exists and the captions fit on the picture. */
export function validateMeme(raw: unknown): Meme | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.template !== "string" || !Object.hasOwn(MEME_TEMPLATES, r.template)) return null;
  if (typeof r.top !== "string" || typeof r.bottom !== "string") return null;
  const top = r.top.trim();
  const bottom = r.bottom.trim();
  const max = MEME_TEMPLATES[r.template].max ?? 60;
  if (!top || !bottom || top.length > max || bottom.length > max) return null;
  return { template: r.template, top, bottom };
}
