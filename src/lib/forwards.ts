import type { CharacterId, Chunk, Forward, GroupId } from "./types";

/**
 * Hand-written forwards. Used for fixed story beats, the Daily challenge,
 * and as a fallback whenever AI generation fails validation or is unavailable.
 * Red flags are marked per chunk, so every puzzle is machine-checkable.
 */
type Curated = { id: string; day: number; group?: GroupId; sender: CharacterId; isFake: boolean; chunks: Chunk[]; explanation: string };

export const CURATED: Curated[] = [
  // ───────── Day 1 ─────────
  {
    id: "d1-gm",
    day: 1,
    sender: "badePapa",
    isFake: false,
    chunks: [
      { t: "🌸🌞 Good Morning Ji 🌞🌸" },
      { t: " Wishing all family members a blessed Tuesday." },
      { t: " Drink water, take your medicines on time, and call your parents today. 🙏" },
    ],
    explanation: "Harmless — and honestly sweet. Not every forward needs a fact-check. A 👍 keeps the peace.",
  },
  {
    id: "d1-charge",
    day: 1,
    sender: "badePapa",
    isFake: true,
    chunks: [
      { t: "⚠️ VERY URGENT ⚠️" },
      { t: " From tomorrow WhatsApp will charge ₹1 for every Good Morning image!!", flag: "No source — and WhatsApp has never charged per message." },
      { t: " Message is from Mark Zuckerberg himself.", flag: "Fake authority. Zuckerberg isn't messaging your family group." },
      { t: " Forward this to 10 groups and your account stays FREE forever.", flag: "Chain-letter bait — 'forward to 10 groups' is the classic hoax tell." },
      { t: " 🙏 Jai Shree Krishna" },
    ],
    explanation: "A years-old chain hoax. Real policy changes come from official announcements, not 'forward to 10 groups'.",
  },
  {
    id: "d1-mars",
    day: 1,
    sender: "badePapa",
    isFake: true,
    chunks: [
      { t: "🔴 Tonight at 12:30 AM, Mars will look as BIG as the Moon!", flag: "Mars never looks Moon-sized from Earth — this hoax has circulated since 2003." },
      { t: " Happens only once in 75 years.", flag: "Made-up rarity to create urgency." },
      { t: " NASA confirmed.", flag: "'NASA confirmed' with no link or date." },
      { t: " Wake up the kids, don't miss!! 🌕🔴" },
    ],
    explanation: "Mars at its closest is still a bright dot. The 'two moons' hoax returns every few years.",
  },

  // ───────── Day 2 ─────────
  {
    id: "d2-hotwater",
    day: 2,
    sender: "pinkyBua",
    isFake: true,
    chunks: [
      { t: "Doctors in Japan have PROVED", flag: "'Doctors in Japan' — vague, unnamed source." },
      { t: " that drinking hot water every 15 minutes kills all viruses in the throat 🦠🔥.", flag: "No drink kills viruses inside your body — that's not how infections work." },
      { t: " Hospitals don't want you to know this!!", flag: "'They don't want you to know' — a conspiracy hook, not evidence." },
      { t: " Share with everyone you love ❤️" },
    ],
    explanation: "Warm water is soothing, but it doesn't kill viruses. Fake cures make people skip real treatment.",
  },
  {
    id: "d2-onion",
    day: 2,
    sender: "pinkyBua",
    isFake: true,
    chunks: [
      { t: "Old Nani nuskha 🧅:" },
      { t: " keep a cut onion in your socks overnight and it pulls out fever and toxins by morning.", flag: "Onions can't absorb fever or 'toxins' through your feet." },
      { t: " 100% guaranteed, no side effects!!!", flag: "'100% guaranteed' — real medicine never promises that." },
      { t: " Forwarded as received. 🙏" },
    ],
    explanation: "No study supports onion-sock detox. A high fever needs a doctor, not a vegetable.",
  },
  {
    id: "d2-camp",
    day: 2,
    sender: "pinkyBua",
    isFake: false,
    chunks: [
      { t: "📢 Free BP & sugar check-up camp" },
      { t: " this Sunday 9 AM–1 PM at Shanti Nagar community hall," },
      { t: " organised by the Residents' Welfare Association with City Hospital." },
      { t: " Bring your old reports. 🙏" },
    ],
    explanation: "Real. Specific time, place and organiser you can verify — that's what a genuine notice looks like.",
  },
  {
    id: "d2-haldi",
    day: 2,
    sender: "pinkyBua",
    isFake: true,
    chunks: [
      { t: "Good news for all mothers 💛🙏" },
      { t: " Haldi doodh at night = no need of any vaccine ever!", flag: "Turmeric milk is nice, but it does not replace vaccines." },
      { t: " My friend's cousin is a nurse, she told.", flag: "A friend's cousin's nurse — a source chain you can't verify." },
      { t: " Share before it is DELETED!!", flag: "'Share before deleted' — urgency bait." },
    ],
    explanation: "Haldi has some anti-inflammatory compounds, but no food replaces a vaccine.",
  },

  // ───────── Day 3 ─────────
  {
    id: "d3-unesco",
    day: 3,
    sender: "mamaJi",
    isFake: true,
    chunks: [
      { t: "Proud moment 🇮🇳🇮🇳" },
      { t: " UNESCO has declared our national anthem the BEST ANTHEM IN THE WORLD!", flag: "UNESCO doesn't rank national anthems — this hoax has circulated since 2008." },
      { t: " Just a few minutes ago.", flag: "'Just a few minutes ago' — no date, recycled for years." },
      { t: " Every Indian must forward this, if you are a true patriot.", flag: "Guilt-tripping: 'if you are a true patriot' pressures you to share." },
    ],
    explanation: "UNESCO has denied this repeatedly. You can love your anthem without a fake award.",
  },
  {
    id: "d3-om",
    day: 3,
    sender: "mamaJi",
    isFake: true,
    chunks: [
      { t: "Om Namah Shivaya 🙏 Must watch!" },
      { t: " NASA recorded the sound of the Sun 🌞 and it is exactly OM 🕉️!", flag: "NASA's 'sun sounds' are sonified data — they don't say anything." },
      { t: " Scientists are shocked.", flag: "'Scientists are shocked' — which scientists?" },
      { t: " Video below 👇 (audio may not play on your phone)", flag: "A convenient excuse for why you can't check the proof." },
    ],
    explanation: "NASA has published solar 'sounds' made by converting data to audio. None of them say Om.",
  },
  {
    id: "d3-chandrayaan",
    day: 3,
    sender: "mamaJi",
    isFake: false,
    chunks: [
      { t: "🚀 Did you know?" },
      { t: " Chandrayaan-3 landed near the Moon's south pole on 23 August 2023," },
      { t: " making India the first country to land in that region." },
      { t: " 23 August is now celebrated as National Space Day. 🇮🇳" },
    ],
    explanation: "True — confirmed by ISRO. Pride is great when the facts are right. Debunking true news costs you trust.",
  },
  {
    id: "d3-chip",
    day: 3,
    sender: "mamaJi",
    isFake: true,
    chunks: [
      { t: "New currency notes have a GPS NANO CHIP" },
      { t: " that can be tracked by satellite even 120 m under the ground!", flag: "A paper note can't hold a satellite-tracked chip — the RBI denied it." },
      { t: " RBI governor confirmed on TV.", flag: "Fake attribution to an official, with no clip or date." },
      { t: " Very good step for black money. Forward to all!!" },
    ],
    explanation: "The 'GPS chip in notes' story went viral in 2016 and was officially denied.",
  },

  // ───────── Day 4 ─────────
  {
    id: "d4-electricity",
    day: 4,
    sender: "papa",
    isFake: true,
    chunks: [
      { t: "Dear Customer, your electricity will be DISCONNECTED tonight at 9:30 PM", flag: "Utilities don't threaten same-night cuts over WhatsApp." },
      { t: " because your previous month bill was not updated." },
      { t: " Please immediately contact our electricity officer 98XXXXXX21", flag: "A personal mobile number instead of an official helpline." },
      { t: " Thank you." },
    ],
    explanation: "A classic scam: panic + a personal number. Real bills are checked on the official app or website.",
  },
  {
    id: "d4-kbc",
    day: 4,
    sender: "papa",
    isFake: true,
    chunks: [
      { t: "🎉 Congratulations! Your WhatsApp number has won ₹25,00,000 in KBC Lucky Draw!", flag: "You can't win a lottery you never entered." },
      { t: " To claim, send a processing fee of ₹12,500", flag: "Real prizes never ask you to pay first." },
      { t: " to our RBI-approved manager. Offer valid 24 hours only!", flag: "Countdown pressure to stop you thinking." },
      { t: " Contact: Mr. Rana Pratap Singh, KBC Head Office 🙏" },
    ],
    explanation: "The KBC lottery scam has cheated thousands. If you must pay to receive a prize, it's a scam.",
  },
  {
    id: "d4-otp",
    day: 4,
    sender: "papa",
    isFake: false,
    chunks: [
      { t: "🔒 Important from the bank:" },
      { t: " We will NEVER ask for your OTP, PIN or password on call, SMS or WhatsApp." },
      { t: " If anyone asks, it is fraud. Report it on the national cyber-crime helpline 1930." },
    ],
    explanation: "Real advice. 1930 is India's national cyber-fraud helpline. This one's worth forwarding!",
  },
  {
    id: "d4-kyc",
    day: 4,
    sender: "papa",
    isFake: true,
    chunks: [
      { t: "Sir your SIM KYC is expired 🚫" },
      { t: " SIM will be BLOCKED in 2 hours.", flag: "A fake deadline to make you panic." },
      { t: " Download 'QuickSupport' app and share the code with our executive.", flag: "Screen-sharing apps let scammers control your phone." },
      { t: " — Customer Care", flag: "No company name — just 'Customer Care'." },
    ],
    explanation: "Telecom companies never ask you to install remote-access apps. This is how bank accounts get emptied.",
  },

  // ───────── Day 5 ─────────
  {
    id: "d5-tick",
    day: 5,
    sender: "mamaJi",
    isFake: true,
    chunks: [
      { t: "‼️ NEW WHATSAPP RULES from tomorrow ‼️" },
      { t: " All calls will be recorded and all messages monitored by the government.", flag: "WhatsApp messages are end-to-end encrypted — this hoax has done the rounds for years." },
      { t: " 3 blue ticks ✔✔✔ = govt has seen your message. 1 blue 2 red = action will be taken.", flag: "Made-up tick colours — WhatsApp has no red ticks." },
      { t: " Don't send anything about politics. Inform everyone!" },
    ],
    explanation: "Fact-checkers and the government's own fact-check unit have called this fake many times.",
  },
  {
    id: "d5-quote",
    day: 5,
    sender: "pinkyBua",
    isFake: true,
    chunks: [
      { t: "See what THIS leader said 😡:" },
      { t: " 'Middle class people should stop eating vegetables to save money.'", flag: "No date, no video, no record — just a quote in quotation marks." },
      { t: " Shared by a senior journalist.", flag: "An unnamed 'senior journalist'." },
      { t: " Shame! Forward so the whole country knows!!", flag: "Outrage + forward request — built to make you angry first, think later." },
    ],
    explanation: "Fake quotes are the fastest way to start a family fight. If there's no clip or record, don't trust it.",
  },
  {
    id: "d5-voter",
    day: 5,
    sender: "mamaJi",
    isFake: false,
    chunks: [
      { t: "🗳️ Voter ID enrolment & correction camp" },
      { t: " this Saturday 10 AM–4 PM at Municipal School No. 3." },
      { t: " Bring Aadhaar and address proof. You can also apply online on the official voters' portal." },
    ],
    explanation: "A genuine, specific, verifiable civic notice. Not every political-ish message is fake.",
  },

  // ───────── Day 6 ─────────
  {
    id: "d6-bp",
    day: 6,
    sender: "nani",
    isFake: true,
    chunks: [
      { t: "Beta read this 🙏🌸" },
      { t: " Ayurveda doctor says drink lauki juice with amla every morning" },
      { t: " and you can STOP your BP tablets in 7 days.", flag: "Stopping BP medicine suddenly can be dangerous — only a doctor can change it." },
      { t: " English medicines are slow poison, pharma companies are hiding this.", flag: "'Pharma is hiding the cure' — a conspiracy, not evidence." },
      { t: " Dr. Sharma (Gold Medalist) 🥇", flag: "An unverifiable credential added for authority." },
      { t: " Nani is trying from today ❤️" },
    ],
    explanation: "This is the one that matters. Stopping BP medicine without a doctor can cause a stroke. Misinformation isn't funny when it reaches the people you love.",
  },

  // ───────── Explore: Society group ─────────
  {
    id: "s-water",
    day: 0,
    group: "society",
    sender: "guptaJi",
    isFake: true,
    chunks: [
      { t: "📢 IMPORTANT NOTICE 📢" },
      { t: " Municipal water supply will be STOPPED for 5 days from tomorrow in whole city.", flag: "A city-wide 5-day cut would be announced officially, not via a forward with no date." },
      { t: " Store water in all buckets tonight itself!!", flag: "Panic instruction designed to make everyone act before checking." },
      { t: " Info from my friend in Jal Board.", flag: "'My friend in the department' — unverifiable source." },
      { t: " Regards, Managing Committee" },
    ],
    explanation: "Real supply cuts come with a date, an area and an official notice. Panic-hoarding causes the shortage it predicts.",
  },
  {
    id: "s-gang",
    day: 0,
    group: "society",
    sender: "kapoorAunty",
    isFake: true,
    chunks: [
      { t: "‼️ Police alert ‼️" },
      { t: " A gang is ringing doorbells and playing a baby-crying sound to make ladies open the door.", flag: "A years-old viral hoax — police have repeatedly denied it." },
      { t: " Commissioner office has confirmed.", flag: "Fake attribution with no name, date or official handle." },
      { t: " Forward to all groups!! Pls be careful everyone 🙏🙏", flag: "Fear + forward request: built to spread, not to inform." },
    ],
    explanation: "Real police advisories are posted on official police handles. Fear-forwards like this one have circulated since 2017.",
  },
  {
    id: "s-meeting",
    day: 0,
    group: "society",
    sender: "guptaJi",
    isFake: false,
    chunks: [
      { t: "Dear Residents," },
      { t: " the Annual General Meeting is on Sunday 28th at 6 PM in the clubhouse." },
      { t: " Agenda: lift repair quotes and the new parking stickers." },
      { t: " Minutes will be shared here after the meeting. Regards, Managing Committee" },
    ],
    explanation: "Real: specific date, place, agenda and a known sender. Boring is often a good sign.",
  },

  // ───────── Explore: College batch group ─────────
  {
    id: "c-crypto",
    day: 0,
    group: "college",
    sender: "bunty",
    isFake: true,
    chunks: [
      { t: "Bro this coin is going 100x by Friday 🚀🚀", flag: "Nobody can promise 100x by a date — that's a pump-and-dump pitch." },
      { t: " Guaranteed returns, zero risk.", flag: "'Guaranteed' + 'zero risk' — the two biggest investment red flags." },
      { t: " Join my VIP Telegram for ₹999 only, only 10 seats left.", flag: "Paid 'VIP' group + fake scarcity = the actual scam." },
      { t: " Bro trust me 🙏" },
    ],
    explanation: "Guaranteed returns don't exist. The person selling the 'tip' is usually the one making money.",
  },
  {
    id: "c-job",
    day: 0,
    group: "college",
    sender: "vicky",
    isFake: true,
    chunks: [
      { t: "GUYS I GOT SELECTED 😭🙏" },
      { t: " Work-from-home data entry job, ₹45,000/month, no interview needed!", flag: "High pay + no interview for data entry is too good to be true." },
      { t: " Just pay ₹2,500 refundable registration fee to confirm the offer letter.", flag: "Real employers never charge you to join." },
      { t: " HR said reply within 2 hours.", flag: "Deadline pressure so you don't verify the company." },
    ],
    explanation: "Fake job offers that ask for a 'registration fee' are among the most common scams targeting graduates.",
  },
  {
    id: "c-hackathon",
    day: 0,
    group: "college",
    sender: "vicky",
    isFake: false,
    chunks: [
      { t: "Anyone free next weekend?" },
      { t: " Our college alumni cell is hosting a free resume review session," },
      { t: " Saturday 11 AM on the official alumni portal — link is on the college website, not here." },
      { t: " Pls register if you're job hunting 🙏" },
    ],
    explanation: "Real: free, specific, and it points you to the official site instead of a random link.",
  },

  // ───────── Explore: Office group ─────────
  {
    id: "o-giftcard",
    day: 0,
    group: "office",
    sender: "bossSir",
    isFake: true,
    chunks: [
      { t: "Fwd from CEO: I'm in a board meeting, can't talk." },
      { t: " Need 10 Amazon gift cards of ₹5,000 for a client urgently.", flag: "The classic CEO gift-card phishing scam." },
      { t: " Buy them and send the codes to me on this new number, will reimburse.", flag: "'New number' + send codes = a scammer impersonating the boss." },
      { t: " Keep it confidential.", flag: "Secrecy request so nobody double-checks." },
    ],
    explanation: "Executives never ask staff to buy gift cards. Verify on a known channel before doing anything.",
  },
  {
    id: "o-tax",
    day: 0,
    group: "office",
    sender: "bossSir",
    isFake: true,
    chunks: [
      { t: "⚠️ New rule from next month:" },
      { t: " 30% extra tax on salaries above ₹50,000 if you don't link PAN with this link 👉 update-pan-now.co", flag: "Tax changes come from official notifications, not WhatsApp links." },
      { t: " Deadline tonight 11:59 PM!", flag: "Midnight deadline to rush you." },
      { t: " Pls fill your bank details there.", flag: "A random link asking for bank details is phishing." },
    ],
    explanation: "Never enter bank or PAN details on links from forwards. Check the official income-tax portal directly.",
  },
  {
    id: "o-holiday",
    day: 0,
    group: "office",
    sender: "priyaHr",
    isFake: false,
    chunks: [
      { t: "Hi team 🙂" },
      { t: " the office will be closed on 1 January for New Year." },
      { t: " The full 2027 holiday list is uploaded on the HR portal." },
      { t: " Reach out to me directly for any questions. Thanks!" },
    ],
    explanation: "Real: from a known HR contact, and it points you to the internal portal instead of an outside link.",
  },
];

export function curatedToForward(c: Curated): Forward {
  return { id: c.id, sender: c.sender, isFake: c.isFake, chunks: c.chunks, explanation: c.explanation, source: "curated" };
}

export function getCurated(id: string): Forward | undefined {
  const c = CURATED.find((x) => x.id === id);
  return c ? curatedToForward(c) : undefined;
}

export function curatedForDay(day: number, exclude: string[] = []): Forward[] {
  return CURATED.filter((c) => c.day === day && !exclude.includes(c.id)).map(curatedToForward);
}

/** Pool for daily / endless (no Nani special). */
export function playablePool(): Forward[] {
  return CURATED.filter((c) => c.day >= 1 && c.day <= 5).map(curatedToForward);
}

export function curatedForGroup(group: GroupId, exclude: string[] = []): Forward[] {
  if (group === "family") return playablePool().filter((f) => !exclude.includes(f.id));
  return CURATED.filter((c) => c.group === group && !exclude.includes(c.id)).map(curatedToForward);
}
