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

export interface Forward {
  id: string;
  sender: CharacterId;
  isFake: boolean;
  chunks: Chunk[];
  /** Shown after the round: why it is fake / real. */
  explanation: string;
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
  | "call";

export interface ChatMsg {
  id: string;
  kind: "msg" | "forward" | "system" | "verdict" | "event";
  from?: CharacterId;
  text?: string;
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
  grade: "perfect" | "ok" | "bad";
  explanation: string;
  missed: string[];
}

export interface ReplyResult {
  playerMessage: string;
  replies: { from: CharacterId; text: string }[];
  source: "ai" | "fallback";
}
