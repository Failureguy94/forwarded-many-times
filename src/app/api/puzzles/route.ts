import { CURATED } from "@/lib/forwards";
import { SCAMS } from "@/lib/scams";
import { validateForward, validateLink } from "@/lib/validate";

/** The full hand-written puzzle set, with answers and the rules every AI puzzle must pass. */
export function GET() {
  return Response.json({
    game: "Forwarded Many Times",
    howPuzzlesWork:
      "Each forward is split into chunks. Chunks with a `flag` are red flags (with the reason shown to the player). Players tap the chunks they think are red flags, then choose how to reply. Some forwards link to an in-game page: its lines can be flagged too, and submitting a scam page means you got scammed.",
    aiPuzzleRules: [
      "isFake must match what the game requested",
      "fake forwards: 2-4 flagged chunks AND at least one innocent chunk",
      "real forwards: zero flagged chunks",
      "2-8 chunks, 60-650 characters total, explanation required",
      "linked pages: 1-3 steps, 2-6 lines each; scam pages have 2-5 red flags (the address can be one) and at least half the lines innocent; genuine pages have none; the address must end in .example",
      "rejected if >60% word overlap with the last 8 forwards",
      "invalid output is dropped and the game falls back to this curated set",
    ],
    scamCatalog: SCAMS.map((x) => ({ id: x.id, hook: x.hook, tells: x.tells })),
    count: CURATED.length,
    puzzles: CURATED.map((c) => ({
      id: c.id,
      chapter: c.day ? `Story day ${c.day}` : `Explore: ${c.group}`,
      sender: c.sender,
      isFake: c.isFake,
      chunks: c.chunks.map((ch) => ({ text: ch.t.trim(), redFlag: ch.flag ?? null })),
      explanation: c.explanation,
      linkedPage: c.link
        ? {
            org: c.link.org,
            url: c.link.url,
            urlRedFlag: c.link.urlFlag ?? null,
            steps: c.link.steps.map((s) => ({ later: s.later ?? null, title: s.title, lines: s.items.map((i) => ({ text: i.t, redFlag: i.flag ?? null })) })),
          }
        : null,
      passesRules: (() => {
        const page = c.link ? validateLink(c.link, c.isFake) : null;
        const msg = validateForward(c, c.isFake, [], !!c.link);
        return page && !page.ok ? page.reason : !msg.ok ? msg.reason : true;
      })(),
    })),
  });
}
