import { CURATED } from "@/lib/forwards";

/** The full hand-written puzzle set, with answers and the rules every AI puzzle must pass. */
export function GET() {
  return Response.json({
    game: "Forwarded Many Times",
    howPuzzlesWork:
      "Each forward is split into chunks. Chunks with a `flag` are red flags (with the reason shown to the player). Players tap the chunks they think are red flags, then choose how to reply.",
    aiPuzzleRules: [
      "isFake must match what the game requested",
      "fake forwards: 2-4 flagged chunks AND at least one innocent chunk",
      "real forwards: zero flagged chunks",
      "2-8 chunks, 60-650 characters total, explanation required",
      "rejected if >60% word overlap with the last 8 forwards",
      "invalid output -> retry once -> fall back to this curated set",
    ],
    count: CURATED.length,
    puzzles: CURATED.map((c) => ({
      id: c.id,
      chapter: c.day ? `Story day ${c.day}` : `Explore: ${c.group}`,
      sender: c.sender,
      isFake: c.isFake,
      chunks: c.chunks.map((ch) => ({ text: ch.t.trim(), redFlag: ch.flag ?? null })),
      explanation: c.explanation,
    })),
  });
}
