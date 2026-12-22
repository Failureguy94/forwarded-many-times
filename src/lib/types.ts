export type CharacterId =
  | "badePapa"
  | "pinkyBua"
  | "mamaJi"
  | "papa"
  | "mummy"
  | "rohan"
  | "nani"
  | "guptaJi"
  | "kapoorAunty"
  | "bunty"
  | "vicky"
  | "bossSir"
  | "priyaHr"
  | "you";

export type GroupId = "family" | "society" | "college" | "office";

export interface Chunk {
  /** The text of this piece of the forward. */
  t: string;
  /** If set, this chunk is a red flag and this is why. */
  flag?: string | null;
}

/** One line on a linked page. Tapping it marks it as suspicious; fields can also be auto-filled. */
export interface LinkItem {
  kind: "info" | "field";
  t: string;
  /** Made-up value a field fills in with. Nothing is ever typed or sent. */
  fill?: string;
  flag?: string | null;
}

export interface LinkStep {
  /** Time skip shown before this step ("3 days later…"). */
  later?: string;
  title: string;
  items: LinkItem[];
  cta: string;
}

/** A page the forward links to. Rendered in-game only. */
export interface LinkPage {
  scamId: string;
  org: string;
  /** Always ends in the reserved .example domain, so it can never be a real site. */
  url: string;
  urlFlag?: string | null;
  look: "form" | "payment" | "offer" | "kyc";
  /** What you lose by submitting (fakes only), e.g. "₹1,999 and two evenings". */
  loss?: string;
  steps: LinkStep[];
}

export interface Meme {
  template: string;
  top: string;
  bottom: string;
}

export interface Forward {
  id: string;
  sender: CharacterId;
  isFake: boolean;
  chunks: Chunk[];
  /** Shown after the round: why it is fake / real. */
  explanation: string;
  link?: LinkPage;
  source: "ai" | "curated";
}

export type Tone =
  | "polite"
  | "savage"
  | "meme"
  | "like"
  | "ignore"
  // Day 6 (Nani) only
  | "links"
  | "call"
  // Outcomes of submitting a linked page
  | "scammed"
  | "enrolled";

export interface ChatMsg {
  id: string;
  kind: "msg" | "forward" | "system" | "verdict" | "event";
  from?: CharacterId;
  text?: string;
  meme?: Meme;
  forward?: Forward;
  verdict?: Verdict;
}

export interface Verdict {
  isFake: boolean;
  found: number;
  total: number;
  wrong: number;
  correctCall: boolean;
  points: number;
  dMisinfo: number;
  dHarmony: number;
  dIzzat: number;
  scammed?: boolean;
  grade: "perfect" | "ok" | "bad";
  explanation: string;
  missed: string[];
}

export interface ReplyResult {
  playerMessage: string;
  replies: { from: CharacterId; text: string }[];
  /** Sent by the player (meme tone) or by the group's joker (when you get scammed). */
  meme?: Meme;
  source: "ai" | "fallback";
}
