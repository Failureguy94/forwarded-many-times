import { allowAI, clientIp, llmJSON } from "@/lib/llm";
import { CAST, groupById } from "@/lib/story";
import { fallbackReply } from "@/lib/fallback";
import { validateReply } from "@/lib/validate";
import type { CharacterId, GroupId, Tone } from "@/lib/types";

const TONE_DESC: Record<Tone, string> = {
  polite: "a respectful, gentle debunk (calls them by relation, 🙏, explains briefly)",
  savage: "a blunt, sarcastic roast of the forward (rude to an elder)",
  meme: "a reaction meme described in *asterisks* plus an emoji, no real explanation",
  like: "just a 👍 approving the forward",
  ignore: "no reply at all (leave playerMessage empty)",
  links: "dumping fact-check links on Nani in English",
  call: "calling Nani on the phone",
};

const SYSTEM = `You voice the members of an Indian WhatsApp group in "Forwarded Many Times", a game about stopping fake forwards.
The player is Chintu (21). Write short, funny, realistic Hinglish WhatsApp messages with emojis. Max 160 characters each.
Never name real politicians, parties, religions or communities.
Output ONLY JSON: {"playerMessage": string, "replies": [{"from": <member id from the list given>, "text": string}]}
- playerMessage: what Chintu sends, in the requested tone. If he caught real red flags, a debunk should cite them specifically; if he caught none, the debunk is vague and weak.
- replies: 1-2 messages. First from the original sender reacting in character to Chintu's tone. Optionally one more from another group member (someone scolds rudeness, someone laughs at memes, etc).
- If the forward was actually TRUE and Chintu debunked it, the family should mock him for it.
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
  } = {};
  try {
    b = await req.json();
  } catch {}

  const sender: CharacterId = b.sender && CAST[b.sender] && b.sender !== "you" ? b.sender : "badePapa";
  const tone: Tone = b.tone && TONE_DESC[b.tone] ? b.tone : "polite";
  const isFake = !!b.isFake;
  const flagsFound = (b.flagsFound ?? []).slice(0, 4).map((f) => String(f).slice(0, 160));

  const grp = groupById(b.group);
  const memberList = [...new Set([sender, ...grp.members])].filter((m) => m !== "you");
  const user = `Group: "${grp.name}". Members you may voice (use these exact ids): ${memberList.map((m) => `${m} = ${CAST[m].name}: ${CAST[m].persona}`).join(" | ")}
Forward sent by ${CAST[sender].name}: """${String(b.text ?? "").slice(0, 600)}"""
Sender persona: ${CAST[sender].persona}
The forward is actually: ${isFake ? "FAKE" : "TRUE / harmless"}.
Chintu's response style: ${TONE_DESC[tone]}.
Red flags Chintu caught: ${flagsFound.length ? flagsFound.join(" | ") : "none"}.
Accuracy of his fact-check: ${Math.round((b.accuracy ?? 0) * 100)}%.`;

  // Scripted replies are just as good for 👍 / ignore / the Nani call — save the free quota.
  const worthAI = tone === "polite" || tone === "savage" || tone === "meme" || tone === "links";
  if (worthAI && allowAI(clientIp(req))) {
    const out = await llmJSON(SYSTEM, user, { tier: "small", temperature: 0.9, timeoutMs: 10000, maxTokens: 300 });
    if (out) {
      const v = validateReply(out.data, memberList);
      if (v) return Response.json({ ...v, source: "ai" });
    }
  }
  return Response.json({ ...fallbackReply(sender, isFake, tone, flagsFound, grp.id), source: "fallback" });
}
