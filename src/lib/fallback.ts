import { CAST, groupById } from "./story";
import type { CharacterId, GroupId, ReplyResult, Tone } from "./types";

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Scripted replies used when AI is unavailable or its output fails validation. */
export function fallbackReply(
  sender: CharacterId,
  isFake: boolean,
  tone: Tone,
  flagsFound: string[],
  group: GroupId = "family",
): Omit<ReplyResult, "source"> {
  const s = CAST[sender].name.replace(/ \(.*\)$/, "");
  const grp = groupById(group);
  const scold: CharacterId = grp.scold === sender ? grp.jester : grp.scold;
  const jester: CharacterId = grp.jester === sender ? grp.scold : grp.jester;
  const spreader: CharacterId = grp.spreader === sender ? grp.scold : grp.spreader;
  const reason = flagsFound[0]?.replace(/\.$/, "") ?? "";

  const player: Record<Tone, string> = {
    polite: reason
      ? `${s}, with respect 🙏 I checked this — ${reason.charAt(0).toLowerCase() + reason.slice(1)}. Let's not forward it.`
      : `${s}, I'm not sure this is true 🙏 maybe we check before forwarding?`,
    savage: reason ? `FAKE. ${reason}. Please stop forwarding everything you see 🤦` : `This is obviously fake. Please stop. 🤦`,
    meme: pick(["*sends 'Source? Trust me bro' meme* 😂", "*sends Uncle-ji-with-magnifying-glass meme* 🔍😂", "*sends 'WhatsApp University graduation' meme* 🎓😂"]),
    like: "👍",
    ignore: "",
    links: "Nani, here are 3 fact-check links 🔗 factcheck.example/bp-myth … please read 🙏",
    call: "📞 Calling Nani…",
  };

  let replies: ReplyResult["replies"] = [];
  if (isFake) {
    switch (tone) {
      case "polite":
        replies =
          sender === "badePapa"
            ? [{ from: sender, text: "Hmm. I am elder to you beta… but ok, I will check before sending. 👍" }]
            : sender === "mamaJi"
              ? [{ from: sender, text: "Ok ok, maybe this one is fake. But my other forwards are 100% correct." }]
              : group !== "family"
                ? [{ from: sender, text: pick(["Oh! Didn't check that. Thanks for flagging 🙏", "Hmm ok, deleting it. Good catch 👍"]) }]
                : [{ from: sender, text: "Oh! I didn't know beta 🙏 thank you for telling nicely ❤️" }];
        break;
      case "savage":
        replies = [
          {
            from: sender,
            text:
              group !== "family"
                ? pick(["Wow. No need to be so rude in a group 😒", "Could've just DMed me, but ok 🙄"])
                : sender === "mamaJi"
                  ? "IS THIS HOW YOU TALK TO ELDERS NOW??? 😡"
                  : "Is this how you talk to elders now?? 😢",
          },
          { from: scold, text: group === "family" ? "Chintu. 😶 Call me." : group === "office" ? "Let's keep this group professional please 🙂" : "Arre, please maintain decorum in the group 🙏" },
        ];
        break;
      case "meme":
        replies = [
          { from: jester, text: pick(["💀💀💀 Chintu cooked", "LMAOOO 😭 the magnifying glass", "😂😂😂 source??"]) },
          { from: sender, text: "What is this cartoon. Not funny. 😒" },
        ];
        break;
      case "like":
        replies = [
          { from: sender, text: "See, even Chintu agrees 👍 Forwarding to my other groups also." },
          { from: jester, text: "you LIKED it?? 💀" },
        ];
        break;
      case "ignore":
        replies = [{ from: spreader, text: group === "office" ? "Forwarded to the whole department 👍" : "Forwarded to my other groups also 👍🙏" }];
        break;
      case "links":
        replies = [{ from: "nani", text: "Beta these are English links… Nani can't read so small 🙏 but you are saying, ok." }];
        break;
      case "call":
        replies = [{ from: "nani", text: "Ok beta. Tablets also, lauki also. 😄 Love you 🌸" }];
        break;
    }
  } else {
    switch (tone) {
      case "like":
        replies = [{ from: sender, text: group === "family" ? pick(["Thank you beta ❤️", "At least someone reads my messages 🙏", "👍👍 Good boy Chintu"]) : pick(["Thanks 🙏", "At least someone reads my messages 😅"]) }];
        break;
      case "ignore":
        replies = [{ from: sender, text: "Nobody replies in this group only 😒" }];
        break;
      default:
        replies = [
          { from: sender, text: "But this is TRUE. You don't even read before replying? 🙄" },
          { from: jester, text: "Chintu fact-checked a fact 💀" },
        ];
    }
  }
  return { playerMessage: player[tone], replies };
}
