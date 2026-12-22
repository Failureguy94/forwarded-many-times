import type { CharacterId, GroupId } from "./types";

export interface Character {
  id: CharacterId;
  name: string;
  emoji: string;
  color: string; // name colour in group chat
  persona: string; // used in AI prompts
}

export const CAST: Record<CharacterId, Character> = {
  badePapa: {
    id: "badePapa",
    name: "Bade Papa",
    emoji: "👴",
    color: "#f7a440",
    persona:
      "Bade Papa, 68, retired bank clerk, eldest of the family. King of good-morning flower images. Proud, stubborn, says 'I am elder to you beta' when corrected, but secretly respects facts if you're polite.",
  },
  pinkyBua: {
    id: "pinkyBua",
    name: "Pinky Bua",
    emoji: "👩‍🦱",
    color: "#e26ab6",
    persona:
      "Pinky Bua, 52, home-remedy queen. Loves haldi, hot water and nuskhas. Emotional, gets hurt easily, uses lots of ❤️🙏 emojis. Softens if you're kind.",
  },
  mamaJi: {
    id: "mamaJi",
    name: "Mama Ji",
    emoji: "🧔",
    color: "#53bdeb",
    persona:
      "Mama Ji, 55, self-declared professor of WhatsApp University. Loves 'proud moment' forwards and long arguments, picks fights, types in CAPS when angry.",
  },
  papa: {
    id: "papa",
    name: "Papa",
    emoji: "👨",
    color: "#06cf9c",
    persona:
      "Papa, 50, sweet and hard-working but trusts any message that says 'Dear Sir' or 'Customer Care'. Easily panics about bills and bank accounts. Calls the player 'Chintu'.",
  },
  mummy: {
    id: "mummy",
    name: "Mummy",
    emoji: "👩",
    color: "#ffd279",
    persona:
      "Mummy, 48, the peacekeeper. Calm, wise, always reminds Chintu not to insult elders. Short replies.",
  },
  rohan: {
    id: "rohan",
    name: "Rohan",
    emoji: "🧢",
    color: "#a991f7",
    persona:
      "Rohan, 19, cousin, meme lord, chaotic ally. Gen-Z slang, 💀😂, roasts everyone equally.",
  },
  nani: {
    id: "nani",
    name: "Nani",
    emoji: "👵",
    color: "#ff8f8f",
    persona:
      "Nani, turning 75. Sweet, trusts everyone, types slowly with many 🙏🌸. Does not understand English links. Loves Chintu more than anyone.",
  },
  guptaJi: {
    id: "guptaJi",
    name: "Gupta Ji (Secretary)",
    emoji: "🧓",
    color: "#f7a440",
    persona:
      "Gupta Ji, 60, housing society secretary. Posts 'IMPORTANT NOTICE' about everything, loves rules and police advisories, signs off 'Regards, Managing Committee'.",
  },
  kapoorAunty: {
    id: "kapoorAunty",
    name: "Kapoor Aunty",
    emoji: "💅",
    color: "#e26ab6",
    persona:
      "Mrs. Kapoor, 50, kitty-party queen of the society. Forwards every rumour within 4 seconds, adds 'Pls be careful everyone 🙏🙏'.",
  },
  bunty: {
    id: "bunty",
    name: "Bunty",
    emoji: "🕶️",
    color: "#53bdeb",
    persona:
      "Bunty, 24, college batchmate turned 'finance influencer'. Pushes crypto, stock tips and 'earn ₹5000 daily from home' links. Says 'bro trust me'.",
  },
  vicky: {
    id: "vicky",
    name: "Vicky",
    emoji: "🎧",
    color: "#a991f7",
    persona:
      "Vicky, 24, batchmate, unemployed and desperate for a job, falls for every fake job offer and internship link. Sarcastic but sweet.",
  },
  bossSir: {
    id: "bossSir",
    name: "Manager Sir",
    emoji: "👔",
    color: "#06cf9c",
    persona:
      "Manager Sir, 45, forwards 'motivational' posts and urgent-sounding policy messages at 11 PM. Hates being corrected in public, appreciates 'quick sync' DMs.",
  },
  priyaHr: {
    id: "priyaHr",
    name: "Priya (HR)",
    emoji: "📋",
    color: "#ffd279",
    persona:
      "Priya from HR, 30, keeps the office group 'professional 🙂', reminds people of policy, secretly relieved when someone flags phishing.",
  },
  you: {
    id: "you",
    name: "You (Chintu)",
    emoji: "🧑‍💻",
    color: "#25d366",
    persona: "Chintu, 21, the only tech-savvy kid in the family.",
  },
};

export interface DayConfig {
  day: number;
  title: string;
  theme: string; // for AI generation
  senders: CharacterId[];
  intro: string[];
  mummyHint: string;
  rounds: number;
  /** Fixed curated forward ids to play in order; remaining rounds are AI/curated pool. */
  fixed?: string[];
  timer?: number; // seconds per round (Day 4)
  special?: "nani" | "civilWar";
}

export const DAYS: DayConfig[] = [
  {
    day: 1,
    title: "Good Morning Flowers",
    theme: "good-morning images, chain messages, 'WhatsApp will start charging' hoaxes, astronomy hoaxes",
    senders: ["badePapa"],
    intro: [
      "Nani turns 75 in 7 days. The whole Sharma family is meeting for the first time in 4 years.",
      "But the family group — “Sharma Parivaar 🙏” — is a war zone of forwards.",
      "You are Chintu. The only one who knows what a 'source' is. Save the group before the party.",
    ],
    mummyHint: "Beta, not every message needs a reply. Bade Papa just wants someone to say good morning back. 🙂",
    rounds: 2,
    fixed: ["d1-gm", "d1-charge"],
  },
  {
    day: 2,
    title: "Garam Paani Cures All",
    theme: "home remedies and miracle health cures (hot water, onions, turmeric) presented as science",
    senders: ["pinkyBua"],
    intro: ["Pinky Bua has discovered a new doctor. On YouTube.", "Health tips are flooding in. Some are harmless. Some are not."],
    mummyHint: "Bua cries easily, beta. If you have to correct her, be soft. 🙏",
    rounds: 3,
    fixed: ["d2-hotwater"],
  },
  {
    day: 3,
    title: "WhatsApp University",
    theme: "fake 'proud moment' national pride claims, fake NASA/UNESCO announcements, fake science facts",
    senders: ["mamaJi"],
    intro: ["Mama Ji has enrolled in WhatsApp University. He is now a professor.", "Careful — some of his facts are actually true."],
    mummyHint: "Mama Ji loves to argue. Don't feed it. But don't let him spread nonsense either.",
    rounds: 3,
    fixed: ["d3-unesco", "l-freecourse"],
  },
  {
    day: 4,
    title: "Sir, Your Account Is Blocked",
    theme: "financial scams: fake electricity disconnection, fake lottery, fake KYC, fake bank messages asking for money or OTP",
    senders: ["papa"],
    intro: ["Papa got a message. Then another. They all start with “Dear Customer”.", "⏱️ Scams move fast. You have 25 seconds per message before Papa clicks the link."],
    mummyHint: "Papa almost paid ₹12,500 to someone yesterday. Please watch him today, beta. 😟",
    rounds: 3,
    fixed: ["d4-electricity", "l-kyc"],
    timer: 25,
  },
  {
    day: 5,
    title: "Civil War",
    theme: "politics-style hoaxes that cause family fights: fake 'new WhatsApp rules', fake outrage quotes, fake government announcements (never name real politicians or parties, no communal content)",
    senders: ["mamaJi", "pinkyBua"],
    intro: ["Mama Ji forwarded something political.", "Pinky Bua replied. Then Mama Ji replied in CAPS.", "The group is splitting in two."],
    mummyHint: "If this group breaks, Nani will be heartbroken. Keep everyone together. ❤️",
    rounds: 3,
    fixed: ["d5-tick"],
    special: "civilWar",
  },
  {
    day: 6,
    title: "Nani",
    theme: "dangerous medical misinformation",
    senders: ["nani"],
    intro: ["It's quiet in the group today.", "Then Nani types something. Slowly.", "It's not funny anymore."],
    mummyHint: "Nani doesn't read English links, beta. She only listens to you. ❤️",
    rounds: 1,
    fixed: ["d6-bp"],
    special: "nani",
  },
];

export const NANI_CALL: { from: "you" | "nani"; text: string }[] = [
  { from: "nani", text: "Hello? Chintu beta? 🌸 Everything ok?" },
  { from: "you", text: "Nani, I saw the lauki juice message. Please don't stop your BP tablets." },
  { from: "nani", text: "But beta, the doctor in the message said English medicine is poison… 🙏" },
  { from: "you", text: "Nani, that 'doctor' doesn't know you. Dr. Mehta does. Lauki juice is fine — but WITH your tablets." },
  { from: "you", text: "Tomorrow I'll come with you to Dr. Mehta. If he says reduce them, we reduce. Promise?" },
  { from: "nani", text: "…You'll come with me? 🥹 Ok beta. Promise. Tablets also, lauki also. 😄" },
];

export interface Ending {
  id: string;
  title: string;
  emoji: string;
  lines: string[];
}

/** Izzat hit 0: you got scammed (or embarrassed yourself) too many times. */
export const GROUNDED: Ending = {
  id: "grounded",
  emoji: "📵",
  title: "Papa Took Your Phone",
  lines: [
    "“You tell us not to click on links,” Papa said. Then he held out his hand.",
    "Your phone now lives in the steel almirah, next to the good bedsheets.",
    "At Nani's party, Mama Ji introduces you as “our expert”. Everybody laughs.",
    "Anyone can be fooled. Even the one who checks. Especially when he's sure he can't be.",
  ],
};

export function pickEnding(misinfo: number, harmony: number, buaBack: boolean, naniSaved: boolean): Ending {
  if (misinfo <= 45 && harmony >= 60 && naniSaved) {
    return {
      id: "golden",
      emoji: "🏆",
      title: "Forwarded Many Times",
      lines: [
        "Nani's 75th. Everyone came. Even Pinky Bua and Mama Ji are sharing one plate of samosas.",
        "Nani is on her tablets — and drinking lauki juice. Dr. Mehta approved both.",
        "Then Papa's phone buzzes. He's forwarding your scam warning to his office group.",
        "Under your message, a little label appears: “↪↪ Forwarded many times.”",
        "For once, the truth went viral.",
      ],
    };
  }
  if (harmony < 40) {
    return {
      id: "alone",
      emoji: "🍰",
      title: "Right, But Alone",
      lines: [
        "You won every argument.",
        "Bade Papa left the group. Bua isn't talking to you.",
        "You're eating Nani's birthday cake alone in the corner, being correct.",
        "Facts matter. So does how you say them.",
      ],
    };
  }
  if (misinfo > 65) {
    return {
      id: "fallen",
      emoji: "☣️",
      title: "The Group Fell",
      lines: [
        "The family group is now two groups: “Sharma Parivaar 🙏” and “Sharma Parivaar 🙏 (Real)”.",
        "Nobody knows which forwards were true anymore.",
        "At the party, Papa asks you how to get his ₹12,500 back.",
        "Misinformation doesn't need you to agree. It only needs you to stay quiet.",
      ],
    };
  }
  return {
    id: "bittersweet",
    emoji: "🌗",
    title: "Almost Family",
    lines: [
      "The party happened. Mostly peacefully.",
      buaBack ? "Pinky Bua came back. She's still a little cold with Mama Ji." : "Pinky Bua didn't come. Nani kept looking at the door.",
      naniSaved ? "Nani is back on her tablets. That's the win that matters." : "Nani is still drinking only lauki juice. You make a note to call her tomorrow.",
      "The group survived. Not every fake did.",
    ],
  };
}

export interface GroupConfig {
  id: GroupId;
  name: string;
  emoji: string;
  members: CharacterId[];
  senders: CharacterId[];
  theme: string;
  /** who scolds rudeness / who laughs at memes / who spreads ignored fakes */
  scold: CharacterId;
  jester: CharacterId;
  spreader: CharacterId;
  blurb: string;
}

export const GROUPS: GroupConfig[] = [
  {
    id: "family",
    name: "Sharma Parivaar 🙏",
    emoji: "👨‍👩‍👧‍👦",
    members: ["badePapa", "pinkyBua", "mamaJi", "papa", "mummy", "rohan", "nani"],
    senders: ["badePapa", "pinkyBua", "mamaJi", "papa"],
    theme: "a mix of family-group forwards: chain hoaxes, miracle home remedies, fake 'proud moment' facts, scam messages",
    scold: "mummy",
    jester: "rohan",
    spreader: "papa",
    blurb: "Home turf. Good morning flowers & haldi cures.",
  },
  {
    id: "society",
    name: "Green Valley Residents 🏘️",
    emoji: "🏘️",
    members: ["guptaJi", "kapoorAunty", "papa", "mummy"],
    senders: ["guptaJi", "kapoorAunty"],
    theme:
      "housing-society rumours: fake water/electricity cut notices, fake 'police advisory' about thief gangs (never name any community), fake parking fines, fake maintenance payment links, fake 'new society rules'",
    scold: "guptaJi",
    jester: "kapoorAunty",
    spreader: "kapoorAunty",
    blurb: "Police advisories, water cuts & aunty intel.",
  },
  {
    id: "college",
    name: "Batch of 2019 😎",
    emoji: "🎓",
    members: ["bunty", "vicky", "rohan"],
    senders: ["bunty", "vicky"],
    theme:
      "get-rich-quick and career scams aimed at young people: 'guaranteed' crypto/stock tips, fake job offers asking for registration fees, fake internship links, 'earn ₹5000 daily from home', fake exam paper leaks",
    scold: "vicky",
    jester: "rohan",
    spreader: "vicky",
    blurb: "Crypto bros, fake jobs & 'bro trust me'.",
  },
  {
    id: "office",
    name: "Team Synergy 🚀",
    emoji: "💼",
    members: ["bossSir", "priyaHr"],
    senders: ["bossSir", "priyaHr"],
    theme:
      "workplace misinformation and phishing: 'CEO urgently needs gift cards', fake HR policy changes, fake 'new salary tax rule' forwards, fake layoff rumours, suspicious 'update your payroll details' links",
    scold: "priyaHr",
    jester: "priyaHr",
    spreader: "bossSir",
    blurb: "Phishing, fake policies & 11 PM 'urgent' pings.",
  },
];

export const groupById = (id?: string) => GROUPS.find((g) => g.id === id) ?? GROUPS[0];
