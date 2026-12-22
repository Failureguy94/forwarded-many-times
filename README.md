# ↪↪ Forwarded Many Times

> Nani turns 75 in 7 days. The whole family is coming.
> But the family WhatsApp group is drowning in fake forwards.
> **Save the group before the party.**

A browser game about a real problem in almost every Indian household: **fake forwards in the family WhatsApp group**, and how hard it is to stop them without starting a family war.

**Play:** https://sourcekyahai.live  (*"source kya hai?"*: "what's the source?", the question every family group needs)

Backup link: https://forwarded-many-times-smoky.vercel.app

Built at **LARPATHON 2026**: blank repo at 11:45 AM IST, shipped by 6 PM.

---

## The real problem
Every morning our family group fills up with "NASA confirms…", "Hot water kills viruses…", "Your electricity will be cut tonight, call this number…". Correcting elders feels rude, staying quiet lets the fakes spread, and some of these forwards (scams, medical myths) cause real harm.

**How the game handles it:** you learn to *spot* red flags, and you learn to *correct people kindly*. Being right isn't enough. You have to keep the family together too.

## How to play
1. A forward arrives in **Sharma Parivaar 🙏**.
2. **Tap the suspicious parts** of the message to mark red flags 🚩.
3. Choose how to reply: 🙏 politely debunk · 🔥 roast it · 😂 meme reply · 👍 seems legit · 🙈 ignore.
4. The relatives reply **in character**, and a verdict card shows what you caught and what you missed.

Two meters:
- ☣️ **Misinformation**: rises when fakes spread. At 100, the group falls.
- ❤️ **Harmony**: drops when you're rude, or when you "debunk" something that was actually true. At 0, the family stops talking to you.

## Story mode: 7 days, 7 chapters
| Day | Chapter | Mechanic |
|---|---|---|
| 1 | Good Morning Flowers | Tutorial: not every forward needs a fact-check |
| 2 | Garam Paani Cures All | Health hoaxes; Pinky Bua gets hurt if you're harsh |
| 3 | WhatsApp University | "Proud moment" fakes mixed with **true** facts |
| 4 | Sir, Your Account Is Blocked | Scams on a **25-second timer** before Papa clicks the link |
| 5 | Civil War | A political forward splits the group, and Bua leaves; you need Harmony ≥ 50 to bring her back |
| 6 | Nani | Nani stops her BP tablets because of a forward. Facts and links don't work. **Calling her does.** |
| 7 | The Party | One of 4 endings, based on your meters and choices |

### The twist
**You can't fact-check your way into someone's heart.** The 🔥 roast is the *most effective* debunk, but it wrecks Harmony. The best ending needs low misinformation *and* high harmony, plus a phone call instead of a link dump on the day it matters most.

In the golden ending, Papa forwards *your* scam warning to his office group, and it gets the label **"↪↪ Forwarded many times."** For once, the truth went viral.

## Modes
- **📖 Story**: the 7-day arc above.
- **📅 Daily Check**: the same 5 forwards for everyone each day (date-seeded), with a Wordle-style 🟩🟨🟥 share card.
- **♾️ Endless: explore 4 groups.** It opens as a WhatsApp chat list. Survive 4 forwards in a group to get added to the next one, and your meters carry over:
  - 👨‍👩‍👧‍👦 **Sharma Parivaar**: good-morning flowers, haldi cures, WhatsApp University
  - 🏘️ **Green Valley Residents** (housing society): fake water cuts, "police advisories", payment links
  - 🎓 **Batch of 2019** (college friends): "guaranteed" crypto tips, fake job offers with registration fees
  - 💼 **Team Synergy** (office): CEO gift-card phishing, fake tax rules, payroll links

  Each group has its own cast, its own kind of fake, and its own AI theme. Fakes spread faster the longer you survive.

## AI mode
AI does two jobs in the game:
1. **Forward generation** (`/api/forward`): given the day's theme and the sender's persona, the model writes a brand-new fake or real forward, **split into chunks with the red flags labelled** and a one-line reason for each flag.
2. **Family replies** (`/api/reply`): the model writes Chintu's message in the tone you chose (citing the flags you *actually* caught, so a lazy fact-check comes out vague) and the relatives' in-character reactions.

AI-generated forwards are marked with a ✨ AI badge in the chat.

### Built for free tiers
We have no AI credits, so the game is careful with its calls:
- **Batch + shared pool:** one call generates 3 forwards. Validated ones go into a shared server-side pool, so other players reuse them without new calls.
- **AI only where it adds something:** 👍, ignore and the Nani call use scripted replies. Only real debunks get AI replies.
- **Two quotas:** puzzles use the big model (`llama-3.3-70b-versatile`), and replies use the small, fast one (`llama-3.1-8b-instant`), which has its own larger Groq quota.
- **Soft caps:** a per-player limit and a daily limit (`AI_PER_IP_10MIN`, `AI_DAILY_CAP`), plus a 60-second backoff after any 429 response. Gemini takes over if Groq runs out, and if both are out, the hand-written content does.

A full Story run uses roughly 8–12 AI calls, and fewer once the pool is warm.

### How puzzles are checked
Every AI-generated forward must pass `src/lib/validate.ts` before it's playable:
- `isFake` matches what the game asked for (about 70% fake and 30% real, so you can't just debunk everything)
- fake forwards have **2–4** flagged chunks **and** at least one innocent chunk (so tapping everything doesn't win)
- real forwards have **zero** flags
- 2–8 chunks, 60–650 characters, and an explanation present
- a novelty check rejects anything that overlaps more than 60% with the last 8 forwards

If the output fails, or no API key is configured, the game falls back to **28 hand-written forwards** (`src/lib/forwards.ts`), which follow the same rules. So the game always works, even with AI down.

**Puzzle file:** [`puzzles.json`](./puzzles.json) contains every hand-written puzzle with its red flags and explanations, plus the rules above. It's also served live at `/api/puzzles`.

### Scoring
- 🚩 +10 per correct flag, −5 per false alarm, +20 for the right call (debunk a fake, or leave a true message alone)
- ☣️ / ❤️ changes depend on your tone and accuracy (`src/lib/scoring.ts`): a polite, accurate debunk is the best combination

### Free models used
- **Google Gemini** (free tier, what the live site uses): `gemini-3.1-flash-lite` with thinking turned off, via its OpenAI-compatible endpoint; `gemini-flash-lite-latest` as backup
- **Groq** (optional, used first if `GROQ_API_KEY` is set): `llama-3.3-70b-versatile` for forwards, `llama-3.1-8b-instant` for replies

No paid APIs.

## Run locally
```bash
npm install
cp .env.example .env.local   # add GROQ_API_KEY and/or GEMINI_API_KEY (optional)
npm run dev
```
Add `?day=4` (or any day from 1 to 6) to the URL to jump straight to that chapter of Story mode.

## Tech
Next.js 16 (App Router), React 19, Tailwind CSS 4, deployed on Vercel. No database: high scores are kept in `localStorage`.

## Known limits
- Story beats (Day 1, Nani's call, the endings) are hand-written on purpose so the narrative stays tight; AI fills in the other rounds.
- Free-tier rate limits can slow AI replies. The game falls back to scripted replies after about 7–9 seconds.
- AI-written "real" forwards are checked for structure, not fact-checked against the web, so a generated "true" fact could still be wrong.
- The Daily challenge draws from the curated pool (so it's identical for everyone), not from AI.
- English and Hinglish only for now.
