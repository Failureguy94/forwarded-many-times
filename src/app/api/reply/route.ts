import { allowAI, clientIp, llmJSON } from "@/lib/llm";
import { CAST, groupById } from "@/lib/story";
import { fallbackReply } from "@/lib/fallback";
import { bankMeme, memeMenu } from "@/lib/memes";
import { validateReply } from "@/lib/validate";
import type { CharacterId, GroupId, Tone } from "@/lib/types";

const TONE_DESC: Record<Tone, string> = {
  polite: "a respectful, gentle debunk (calls them by relation, 🙏, explains briefly)",
  savage: "a blunt, sarcastic roast of the forward (rude to an elder)",
  meme: "a meme IMAGE (fill in the meme object). playerMessage is a very short caption under it, never a description in *asterisks*",
  like: "just a 👍 approving the forward",
  ignore: "no reply at all (leave playerMessage empty)",
  links: "dumping fact-check links on Nani in English",
  call: "calling Nani on the phone",
  scammed: "a sheepish confession that he filled the linked page himself and got scammed",
  enrolled: "saying he checked the page, it is genuine, and he filled it",
};

/** Tones in which Chintu tells the group the message is false. */
const DEBUNKS: Tone[] = ["polite", "savage", "meme", "links"];

const SYSTEM = `You voice the members of an Indian WhatsApp group in "Forwarded Many Times", a game about stopping fake forwards.
The player is Chintu (21). Write short, funny, realistic Hinglish WhatsApp messages with emojis. Max 160 characters each.
Never name real politicians, parties, religions or communities, and never use political insults (like "anti-national").
Output ONLY JSON: {"playerMessage": string, "replies": [{"from": <member id from the list given>, "text": string}], "meme": {"template": <template id>, "top": string, "bottom": string} | null}
- playerMessage: what Chintu sends, in the requested tone. In a debunk he ALWAYS says the forward is wrong or fake, he NEVER agrees with it or says he verified it, even if it is actually true. If he caught real red flags, he cites them specifically; if he caught none, he still doubts it but gives no good reason ("mujhe fake lag raha hai, please don't forward").
- replies: 1-2 messages. First from the original sender reacting in character to Chintu's tone. Optionally one more from another group member (someone scolds rudeness, someone laughs at memes, etc).
- If the forward was actually TRUE and Chintu debunked it, the family should mock him for it.
- If Chintu got SCAMMED himself: 2-3 replies that tease and scold him in character. He is the one who always corrects everybody, so enjoy the irony. One reply should mention calling 1930. Warm family teasing, never cruel.
- "meme" is null unless a meme is requested. When it is requested you MUST fill it in. First decide what is funny about THIS exact message, then pick the template whose meaning matches that joke, and use its captions the way described. Mention a concrete detail from the message (the claim, the amount, the sender). Respect the caption length limit of the template.
- If Chintu ignored or liked a fake, another relative forwards it further.`;

export async function POST(req: Request) {
  let b: {
    sender?: CharacterId;
    text?: string;
    isFake?: boolean;
    tone?: Tone;
    flagsFound?: string[];
    accuracy?: number;
    group?: GroupId;
    loss?: string;
    org?: string;
    recentMemes?: string[];
  } = {};
  try {
    b = await req.json();
  } catch {}

  const sender: CharacterId = b.sender && CAST[b.sender] && b.sender !== "you" ? b.sender : "badePapa";
  const tone: Tone = b.tone && TONE_DESC[b.tone] ? b.tone : "polite";
  const isFake = !!b.isFake;
  const flagsFound = (b.flagsFound ?? []).slice(0, 4).map((f) => String(f).slice(0, 160));

  const loss = String(b.loss ?? "").slice(0, 80);
  const wantMeme = tone === "meme" || tone === "scammed";

  const grp = groupById(b.group);
  const memberList = [...new Set([sender, ...grp.members])].filter((m) => m !== "you");
  const user = `Group: "${grp.name}". Members you may voice (use these exact ids): ${memberList.map((m) => `${m} = ${CAST[m].name}: ${CAST[m].persona}`).join(" | ")}
Forward sent by ${CAST[sender].name}: """${String(b.text ?? "").slice(0, 600)}"""
Sender persona: ${CAST[sender].persona}
The forward is actually: ${isFake ? "FAKE" : "TRUE / harmless"}.
Chintu's response style: ${TONE_DESC[tone]}.${DEBUNKS.includes(tone) ? " He is saying this forward is FAKE." : ""}
Red flags Chintu caught: ${flagsFound.length ? flagsFound.join(" | ") : "none"}.
Accuracy of his fact-check: ${Math.round((b.accuracy ?? 0) * 100)}%.${
    tone === "scammed" ? `\nChintu opened the link, filled the page of "${String(b.org ?? "").slice(0, 60)}" and lost: ${loss || "money"}. The meme makes fun of Chintu.` : ""
  }${wantMeme ? `\nA meme IS requested. Template ids:\n${memeMenu((b.recentMemes ?? []).slice(-6).map(String))}` : ""}`;

  // Scripted replies are just as good for 👍 / ignore / the Nani call — save the free quota.
  const worthAI = tone === "polite" || tone === "savage" || tone === "meme" || tone === "links" || tone === "scammed";
  if (worthAI && allowAI(clientIp(req))) {
    const out = await llmJSON(SYSTEM, user, { tier: "small", temperature: 0.9, timeoutMs: 10000, maxTokens: wantMeme ? 420 : 300 });
    if (out) {
      const v = validateReply(out.data, memberList);
      if (v) {
        const meme = wantMeme ? (v.meme ?? bankMeme(tone === "scammed" ? "scammed" : isFake ? "debunk" : "wrong")) : undefined;
        return Response.json({ ...v, meme, source: "ai" });
      }
    }
  }
  return Response.json({ ...fallbackReply(sender, isFake, tone, flagsFound, grp.id, loss), source: "fallback" });
}
