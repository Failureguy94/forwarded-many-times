import type { GroupId, LinkPage } from "./types";

/**
 * Catalog of common scam patterns. The forward API mixes a random pattern with a
 * sender, a group and a twist, and the AI writes the message AND the linked page
 * in one call. That is what makes the scenarios endless.
 */
export interface ScamType {
  id: string;
  look: LinkPage["look"];
  groups: GroupId[];
  /** How it starts and where the trap is. */
  hook: string;
  /** Details that should give it away, for the attentive. */
  tells: string;
  /** The trap only appears after a time skip. */
  slow?: boolean;
}

export const SCAMS: ScamType[] = [
  // Study & jobs
  { id: "course-fee", look: "form", groups: ["family", "college"], hook: "a 'free' or prestigious course whose form ends in an application fee", tells: "fee goes to a personal UPI ID; approved by a body nobody can look up; seat 'reserved' for minutes" },
  { id: "free-course-cert", look: "form", groups: ["family", "college", "office"], slow: true, hook: "a truly free course; you attend a few online sessions, then must pay to get the certificate", tells: "everyone passes; the fee appears only at the end; the issuer cannot be verified" },
  { id: "internship-deposit", look: "offer", groups: ["college"], slow: true, hook: "an internship that selects you without an interview, then wants a 'refundable' seat deposit", tells: "no interview; huge stipend for one hour a day; deposit before the offer letter" },
  { id: "offer-letter-fee", look: "offer", groups: ["college", "family"], hook: "a job offer that needs a document-verification charge", tells: "free-mail HR address; joining date tomorrow; employer never asks for money" },
  { id: "software-internship", look: "offer", groups: ["college"], slow: true, hook: "a remote internship that makes you buy its 'licensed software' first", tells: "the tool is only sold through their link; tasks never described" },
  { id: "scholarship", look: "form", groups: ["family", "college"], hook: "a scholarship already 'approved' in your name, with a processing fee to release it", tells: "you never applied; paying to receive money" },
  { id: "fake-hackathon", look: "form", groups: ["college", "office"], hook: "a hackathon with an enormous prize that wants a team fee and ID photos", tells: "no judges, venue or rules named; ID photos before selection" },
  { id: "task-job", look: "payment", groups: ["college", "family"], slow: true, hook: "paid to like videos; the first payments are real, then a 'premium task' needs a deposit", tells: "small early payout to build trust; money unlocked only by paying more" },
  // Money
  { id: "kyc", look: "kyc", groups: ["family", "office"], hook: "a KYC or account update that ends by asking for card PIN or OTP", tells: "PIN/OTP requested on a page; freeze threat; lookalike address" },
  { id: "electricity", look: "payment", groups: ["family", "society"], hook: "power will be cut tonight unless a small pending bill is updated", tells: "deadline tonight; officer's personal number; tiny payment to 'verify' the card" },
  { id: "upi-refund", look: "payment", groups: ["family", "society"], hook: "someone 'sent you money by mistake' and shares a page to return it", tells: "no such credit in your own bank app; entering a UPI PIN always sends money" },
  { id: "qr-receive", look: "payment", groups: ["family", "society"], hook: "a buyer for your old sofa sends a page to 'receive' the payment", tells: "PIN or QR scan needed to receive; pays full price without seeing the item" },
  { id: "army-buyer", look: "payment", groups: ["society", "family"], hook: "a tenant or buyer who says he is posted far away on duty and will pay in advance", tells: "ID card photo sent unasked; ₹1 test payment you must approve" },
  { id: "loan-app", look: "kyc", groups: ["family", "college"], hook: "an instant loan with no documents", tells: "asks for all contacts and gallery; insurance fee before the loan is paid out" },
  { id: "invest-group", look: "form", groups: ["college", "office"], slow: true, hook: "a private stock-tips group whose app shows big profits you cannot withdraw", tells: "guaranteed returns; 'tax' to be paid before withdrawal" },
  { id: "lottery", look: "payment", groups: ["family"], hook: "a lucky draw win that needs GST or courier charges first", tells: "you never entered; paying to receive a prize" },
  { id: "tax-refund", look: "kyc", groups: ["office", "family"], hook: "an approved tax refund to be claimed on a page", tells: "asks for card details to receive a refund; expires today" },
  // Pressure
  { id: "parcel", look: "payment", groups: ["family", "society"], hook: "a parcel held for an incomplete address, with a ₹25 re-delivery fee", tells: "no tracking number you recognise; tiny fee is bait for full card details" },
  { id: "courier-code", look: "form", groups: ["society", "family"], hook: "a delivery agent who asks you to dial a code to confirm the parcel", tells: "the code forwards your calls to a stranger; agents never need codes dialled" },
  { id: "digital-arrest", look: "kyc", groups: ["family", "society"], hook: "an 'online case' against your ID that must be cleared on a page before a video call", tells: "no police force arrests by video call; told to keep it secret; 'verification' transfer" },
  { id: "sim-upgrade", look: "kyc", groups: ["family", "office"], hook: "a SIM or number upgrade that needs an OTP", tells: "OTP shared on a page lets someone move your number; service stops in 2 hours" },
  { id: "tech-support", look: "form", groups: ["office", "family"], hook: "a virus alert that wants you to install a screen-sharing app", tells: "a web page cannot scan a phone; remote-access app hands over control" },
  // Society & office
  { id: "maintenance", look: "payment", groups: ["society"], hook: "society maintenance moved to a 'new payment link' with a discount tonight", tells: "personal UPI ID, no notice on the board, treasurer not mentioned" },
  { id: "payroll", look: "kyc", groups: ["office"], hook: "payroll details must be re-entered or salary will be delayed", tells: "asks for the office password; address is not the company portal; sent late at night" },
];

/** Genuine pages, so "it has a link" or "it has a fee" is never proof by itself. */
export const GENUINE: { look: LinkPage["look"]; groups: GroupId[]; hook: string }[] = [
  { look: "form", groups: ["family", "society"], hook: "free health or eye check-up camp registration; pay nothing, bring any ID on the day" },
  { look: "form", groups: ["society"], hook: "society survey (parking, water tank cleaning, festival menu) asking only flat number and choice" },
  { look: "payment", groups: ["college", "family"], hook: "a small paid workshop with a normal fee: named venue, receipt, clear refund rule, option to pay at the desk" },
  { look: "form", groups: ["office", "college"], hook: "event or training sign-up from a known organiser asking only name, team and lunch choice" },
  { look: "form", groups: ["college", "society"], hook: "blood donation or book donation drive with a named place, time and contact desk" },
];

const TWISTS = [
  "the sender proudly says someone else's child already joined",
  "the page is polite, well designed and has no spelling mistakes",
  "the bad detail is tucked into a boring line of fine print",
  "it openly warns readers about fraud to look trustworthy",
  "the amount is small enough that nobody would argue",
  "it shows a review or testimonial that sounds real",
  "the sender admits they are not sure and asks Chintu to check",
];

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export function pickLinkBrief(group: GroupId, fake: boolean): string {
  if (!fake) {
    const g = pick(GENUINE.filter((x) => x.groups.includes(group)));
    return `Genuine page, look "${g.look}", scamId "genuine": ${g.hook}. 1 step. Zero flags anywhere, urlFlag null.`;
  }
  const s = pick(SCAMS.filter((x) => x.groups.includes(group)));
  return `Scam page with EXACTLY 3 flagged items (each "flag" a full sentence) and at least 4 unflagged ones, look "${s.look}", scamId "${s.id}": ${s.hook}. Tells to use: ${s.tells}. Twist: ${pick(TWISTS)}. ${
    s.slow ? 'Use 2-3 steps; step 2 or 3 starts with "later" (e.g. "3 days later… you attended 2 online sessions") and the money request appears only there.' : "Use 1-2 steps; the trap is in the last step."
  }`;
}
