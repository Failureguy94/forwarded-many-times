import { bankMeme } from "./memes";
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
  loss = "",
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
    meme: "",
    like: "👍",
    ignore: "",
    links: "Nani, here are 3 fact-check links 🔗 factcheck.example/bp-myth … please read 🙏",
    call: "📞 Calling Nani…",
    scammed: pick([
      `Guys… I filled the form. I think I got scammed 😭 Lost ${loss || "money"}.`,
      `Ok nobody laugh. That link was fake and it took ${loss || "my money"} 💀`,
    ]),
    enrolled: pick(["Checked it properly, it's genuine ✅ I've filled the form.", "This one is real 👍 Form done."]),
  };

  if (tone === "scammed") {
    const roast: Record<GroupId, [CharacterId, string][][]> = {
      family: [
        [["badePapa", "Beta. You tell US not to forward. And YOU paid them? 😐"], ["mummy", "Chintu. Come to the kitchen. Now. And call 1930 first."]],
        [["pinkyBua", "Hai Ram 😱 our computer expert only got looted! Telling everyone in the other group 🙏"], ["papa", "Even I would not have filled that form."]],
        [["mamaJi", "THIS is what happens when you don't listen to elders. I told you to be careful. 😤"], ["mummy", "You sent the link, bhaiya. 🙂 Chintu, call 1930 right now."]],
      ],
      society: [
        [["guptaJi", "NOTICE: Residents may kindly learn from the mistake of Flat B-304. Regards, Managing Committee"], ["kapoorAunty", "Isn't he the one who corrects everyone? 🙊"]],
        [["kapoorAunty", "Whole building knows already beta 🙈 pls call 1930"], ["guptaJi", "This will be added to the agenda of the next meeting."]],
      ],
      college: [
        [["bunty", "Bro 💀 you made a whole presentation on phishing in 3rd year"], ["vicky", "finally someone more desperate than me 😭 report it on 1930 yaar"]],
        [["vicky", "Mr. 'check the source' has left the chat 😭"], ["bunty", "I'll share this as a case study bro. With your name."]],
      ],
      office: [
        [["bossSir", "Chintu, let us have a quick sync at 9 AM. Bring your laptop. And your charger. 🙂"], ["priyaHr", "Everyone, the cyber-safety training is now compulsory. You can thank Chintu 🙂"]],
        [["priyaHr", "Please change your password right now and report it on 1930 🙂"], ["bossSir", "I only forwarded it. Who told you to FILL it?"]],
      ],
    };
    return { playerMessage: player.scammed, replies: pick(roast[group]).map(([from, text]) => ({ from, text })), meme: bankMeme("scammed") };
  }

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
      case "enrolled":
        replies = [{ from: sender, text: group === "family" ? "See? Not everything I send is fake 😌 Good boy." : "Great, see you there 👍" }];
        break;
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
  return { playerMessage: player[tone], replies, meme: tone === "meme" ? bankMeme(isFake ? "debunk" : "wrong") : undefined };
}
