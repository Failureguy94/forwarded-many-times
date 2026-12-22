import type { Meme } from "./types";

/**
 * Meme templates. Cartoons are original art drawn for this game; the photos are
 * public-domain / CC0 works from Wikimedia Commons (credits in the README).
 * The AI only picks a template and writes the caption, so memes are endless
 * without generating a single image.
 */
export const MEME_TEMPLATES: Record<string, { file: string; use: string; panels?: boolean }> = {
  "uncle-glass": { file: "uncle-glass.svg", use: "uncle inspecting something through a magnifying glass; for 'where is the source?'" },
  "bua-sideeye": { file: "bua-sideeye.svg", use: "aunty giving a judging side-eye" },
  "wa-graduate": { file: "wa-graduate.svg", use: "proud WhatsApp University graduate holding a degree" },
  "empty-wallet": { file: "empty-wallet.svg", use: "Chintu crying over an empty wallet; for losing money to a scam" },
  "no-yes": { file: "no-yes.svg", use: "two panels: top = rejecting something sensible, bottom = happily accepting something silly", panels: true },
  "rohan-laugh": { file: "rohan-laugh.svg", use: "cousin crying with laughter and pointing at someone" },
  "papa-phone": { file: "papa-phone.svg", use: "Papa squinting at his phone, very confused" },
  "nani-detective": { file: "nani-detective.svg", use: "Nani as a smug detective who knew all along" },
  ducreux: { file: "ducreux.jpg", use: "old painting of a nobleman giving a disappointed look over his shoulder" },
  yawning: { file: "yawning.jpg", use: "old painting of a man in a red coat yawning and stretching; for boring, repeated forwards" },
  desperate: { file: "desperate.jpg", use: "old painting of a wide-eyed man grabbing his hair in panic" },
  pearl: { file: "pearl.jpg", use: "famous painting of a girl looking back, innocent and a bit shocked" },
  thinker: { file: "thinker.jpg", use: "The Thinker statue, thinking very hard about something obvious" },
};

export const MEME_IDS = Object.keys(MEME_TEMPLATES);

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

export const memeMenu = () => Object.entries(MEME_TEMPLATES).map(([id, t]) => `${id}: ${t.use}`).join("\n");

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
