"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LinkPageView } from "@/components/LinkPage";
import { MemeImage } from "@/components/Meme";
import { CAST, DAYS, GROUNDED, GROUPS, NANI_CALL, pickEnding, type Ending } from "@/lib/story";
import { curatedForGroup, getCurated, playablePool } from "@/lib/forwards";
import { clamp, flattenLink, mulberry32, scoreRound, todaySeed } from "@/lib/scoring";
import { fallbackReply } from "@/lib/fallback";
import type { CharacterId, ChatMsg, Forward, GroupId, ReplyResult, Tone, Verdict } from "@/lib/types";

type Mode = "story" | "daily" | "endless";
type Screen = "title" | "dayIntro" | "chat" | "dayEnd" | "ending" | "result" | "explore";
type Phase = "idle" | "loading" | "tapping" | "resolving" | "verdict";
type Msg = ChatMsg & { tapped?: number[]; revealed?: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10);
const fwdText = (f: Forward) => f.chunks.map((c) => c.t).join("");

const START = { misinfo: 30, harmony: 70, izzat: 100, score: 0 };
const LINK_CHANCE = 0.4; // share of Endless forwards that open a page
const DAILY_ROUNDS = 5;
const GROUP_ROUNDS = 4; // forwards to survive in a group before the next one unlocks

const TONES: { tone: Tone; label: string; hint: string }[] = [
  { tone: "polite", label: "🙏 Politely debunk", hint: "Correct them kindly" },
  { tone: "savage", label: "🔥 Roast it", hint: "Effective… but rude" },
  { tone: "meme", label: "😂 Meme reply", hint: "Funny, weak debunk" },
  { tone: "like", label: "👍 Seems legit", hint: "Approve it" },
  { tone: "ignore", label: "🙈 Ignore", hint: "Stay out of it" },
];
const NANI_TONES: { tone: Tone; label: string; hint: string }[] = [
  { tone: "links", label: "🔗 Send fact-check links", hint: "Facts, in English" },
  { tone: "savage", label: "🔥 “Nani this is FAKE!”", hint: "Be blunt" },
  { tone: "call", label: "📞 Call Nani", hint: "Talk to her" },
];

export default function Game() {
  const [screen, setScreen] = useState<Screen>("title");
  const [mode, setMode] = useState<Mode>("story");
  const [dayIdx, setDayIdx] = useState(0);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [current, setCurrent] = useState<Forward | null>(null);
  const [tapped, setTapped] = useState<Set<number>>(new Set());
  const [typing, setTyping] = useState<CharacterId | null>(null);
  const [stats, setStats] = useState(START);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [grades, setGrades] = useState<Verdict["grade"][]>([]);
  const [flagTotals, setFlagTotals] = useState({ found: 0, total: 0 });
  const [buaOut, setBuaOut] = useState(false);
  const [buaBack, setBuaBack] = useState(false);
  const [naniSaved, setNaniSaved] = useState(false);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [aiCount, setAiCount] = useState(0);
  const [groupIdx, setGroupIdx] = useState(0);
  const [unlocked, setUnlocked] = useState(1);
  const [groupRound, setGroupRound] = useState(0);
  const [justUnlocked, setJustUnlocked] = useState<GroupId | null>(null);
  const [shake, setShake] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [pageTapped, setPageTapped] = useState<Set<string>>(new Set());
  /** Steps of the linked page seen so far (0 = never opened). */
  const [reached, setReached] = useState(0);

  const statsRef = useRef({ ...START });
  const recentRef = useRef<string[]>([]);
  const usedRef = useRef<string[]>([]);
  const memesRef = useRef<string[]>([]);
  const dailyRef = useRef<Forward[]>([]);
  const callDone = useRef<(() => void) | null>(null);
  /** Next forward fetched in the background while the player reads the current one. */
  const prefetchRef = useRef<{ key: string; p: Promise<Forward> } | null>(null);
  const chosenRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const day = DAYS[dayIdx];
  const roundsThisStage = mode === "story" ? day.rounds : mode === "daily" ? DAILY_ROUNDS : Infinity;
  const isNaniRound = mode === "story" && day.special === "nani";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing, phase]);

  const push = useCallback((m: Omit<Msg, "id">) => {
    const msg = { ...m, id: uid() } as Msg;
    setMessages((prev) => [...prev, msg]);
    return msg.id;
  }, []);

  const applyStats = (dM: number, dH: number, dI: number, pts: number) => {
    const s = statsRef.current;
    s.misinfo = clamp(s.misinfo + dM);
    s.harmony = clamp(s.harmony + dH);
    s.izzat = clamp(s.izzat + dI);
    s.score += pts;
    setStats({ ...s });
    return s;
  };

  // ───────────────────────── round lifecycle ─────────────────────────

  async function fetchForward(dayNum: number, wantFake: boolean, group: GroupId = "family", wantLink = false): Promise<Forward> {
    try {
      const res = await fetch("/api/forward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: dayNum, group, wantFake, wantLink, recent: recentRef.current, exclude: usedRef.current }),
      });
      const j = await res.json();
      if (j?.forward) return j.forward as Forward;
    } catch {}
    const all = curatedForGroup(group);
    const pool = all.filter((f) => !usedRef.current.includes(f.id));
    const list = pool.length ? pool : all.length ? all : playablePool();
    return list[Math.floor(Math.random() * list.length)];
  }

  function fetchEndless(gIdx: number) {
    const wantLink = Math.random() < LINK_CHANCE;
    // Family link scams live in the Day 4 (money scams) pool.
    const dayNum = wantLink ? 4 : 1 + Math.floor(Math.random() * 5);
    return fetchForward(dayNum, Math.random() < 0.7, GROUPS[gIdx].id, wantLink);
  }

  async function startRound(r: number, m: Mode = mode, dIdx: number = dayIdx, gIdx: number = groupIdx) {
    setPhase("loading");
    setTapped(new Set());
    setPageTapped(new Set());
    setReached(0);
    setLinkOpen(false);
    chosenRef.current = false;
    let f: Forward | undefined;
    const d = DAYS[dIdx];

    const key = m === "story" ? `s:${dIdx}:${r}` : m === "endless" ? `e:${gIdx}:${r}` : "";
    const pre = prefetchRef.current?.key === key ? prefetchRef.current.p : null;
    prefetchRef.current = null;

    if (m === "story") {
      const fixedId = d.fixed?.[r];
      f = fixedId ? getCurated(fixedId) : undefined;
      if (!f) f = await (pre ?? fetchForward(d.day, Math.random() < 0.65));
    } else if (m === "daily") {
      f = dailyRef.current[r];
    } else {
      f = await (pre ?? fetchEndless(gIdx));
    }
    if (!f) return;

    setTyping(f.sender);
    await sleep(900 + Math.random() * 500);
    setTyping(null);

    recentRef.current = [...recentRef.current, fwdText(f)].slice(-8);
    usedRef.current.push(f.id);
    if (f.source === "ai") setAiCount((n) => n + 1);
    push({ kind: "forward", from: f.sender, forward: f });
    setCurrent(f);
    setPhase("tapping");

    // Fetch the next forward now, so the AI's latency hides behind reading time.
    if (m === "story" && r + 1 < d.rounds && !d.fixed?.[r + 1]) {
      prefetchRef.current = { key: `s:${dIdx}:${r + 1}`, p: fetchForward(d.day, Math.random() < 0.65) };
    } else if (m === "endless") {
      prefetchRef.current = { key: `e:${gIdx}:${r + 1}`, p: fetchEndless(gIdx) };
    }
    if (m === "story" && d.timer) setTimeLeft(d.timer);
    else setTimeLeft(null);
  }

  async function choose(tone: Tone, timedOut = false) {
    if (!current || phase !== "tapping" || chosenRef.current) return;
    chosenRef.current = true;
    setPhase("resolving");
    setTimeLeft(null);
    setLinkOpen(false);
    const f = current;
    const pressure = mode === "endless" ? Math.floor(grades.length / 4) * 2 : 0;
    const groupId: GroupId = mode === "endless" ? GROUPS[groupIdx].id : "family";
    const flat = flattenLink(f, tapped, pageTapped, reached);
    const v = scoreRound(flat.forward, flat.tapped, tone, pressure);
    if (timedOut) v.dMisinfo += 10;
    const flagsFound = flat.forward.chunks.filter((c, i) => c.flag && flat.tapped.has(i)).map((c) => c.flag as string);
    const tappedArr = [...tapped];

    // lock + reveal the forward bubble
    setMessages((prev) =>
      prev.map((m) => (m.forward?.id === f.id ? { ...m, tapped: tappedArr, revealed: true } : m)),
    );

    if (timedOut) {
      push({ kind: "event", text: "⏱️ Too slow! Papa already clicked the link… 😱" });
      setShake(true);
      setTimeout(() => setShake(false), 800);
      await sleep(700);
    }

    if (tone === "scammed") {
      push({ kind: "event", text: `🪤 You submitted the form · lost ${f.link?.loss ?? "money"}` });
      setShake(true);
      setTimeout(() => setShake(false), 800);
      await sleep(900);
    } else if (tone === "enrolled") {
      push({ kind: "event", text: "📝 You filled the form" });
      await sleep(500);
    }

    if (tone === "call") {
      setCallOpen(true);
      await new Promise<void>((res) => (callDone.current = res));
      setCallOpen(false);
    }

    if (tone !== "ignore" && tone !== "call") setTyping("you");
    let reply: ReplyResult;
    try {
      const res = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: f.sender,
          text: fwdText(f),
          isFake: f.isFake,
          tone,
          flagsFound,
          accuracy: v.total ? v.found / v.total : 0,
          group: groupId,
          loss: f.link?.loss,
          org: f.link?.org,
          recentMemes: memesRef.current,
        }),
      });
      reply = await res.json();
      if (!reply?.replies) throw new Error("bad");
    } catch {
      reply = { ...fallbackReply(f.sender, f.isFake, tone, flagsFound, groupId, f.link?.loss), source: "fallback" };
    }
    if (reply.meme) memesRef.current = [...memesRef.current, reply.meme.template].slice(-6);
    await sleep(500);
    setTyping(null);
    if (tone === "call") push({ kind: "event", text: "📞 You called Nani · 2 min 14 sec" });
    else if (tone === "meme" && reply.meme) push({ kind: "msg", from: "you", meme: reply.meme, text: reply.playerMessage });
    else if (reply.playerMessage) push({ kind: "msg", from: "you", text: reply.playerMessage });
    if (reply.source === "ai") setAiCount((n) => n + 1);

    for (const r of reply.replies) {
      await sleep(450);
      setTyping(r.from);
      await sleep(650 + Math.min(900, r.text.length * 12));
      setTyping(null);
      push({ kind: "msg", from: r.from, text: r.text });
    }
    if (tone === "scammed" && reply.meme) {
      const joker = GROUPS.find((g) => g.id === groupId)?.jester ?? "rohan";
      setTyping(joker);
      await sleep(900);
      setTyping(null);
      push({ kind: "msg", from: joker, meme: reply.meme });
    }

    // civil war beat
    if (mode === "story" && day.special === "civilWar" && round === 0) {
      await sleep(500);
      push({ kind: "event", text: "Pinky Bua left the group 💔" });
      setBuaOut(true);
    }
    if (isNaniRound) setNaniSaved(tone === "call");

    await sleep(400);
    push({ kind: "verdict", verdict: v });
    const s = applyStats(v.dMisinfo, v.dHarmony, v.dIzzat, v.points);
    setGrades((g) => [...g, v.grade]);
    setFlagTotals((t) => ({ found: t.found + v.found, total: t.total + v.total }));
    if (v.grade === "bad") {
      setShake(true);
      setTimeout(() => setShake(false), 800);
    }
    if (s.misinfo >= 100 || s.harmony <= 0 || s.izzat <= 0) setGameOver(true);
    setPhase("verdict");
  }

  // Day-4 timer
  useEffect(() => {
    if (phase !== "tapping" || timeLeft === null || linkOpen) return; // the clock waits while you read a page
    if (timeLeft <= 0) {
      const t0 = setTimeout(() => choose("ignore", true), 0);
      return () => clearTimeout(t0);
    }
    const t = setTimeout(() => setTimeLeft((x) => (x === null ? null : x - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft, linkOpen]);

  function next() {
    if (gameOver) {
      finish();
      return;
    }
    const r = round + 1;
    if (mode === "endless") {
      const gr = groupRound + 1;
      if (gr >= GROUP_ROUNDS) {
        if (groupIdx === unlocked - 1 && unlocked < GROUPS.length) {
          setJustUnlocked(GROUPS[unlocked].id);
          setUnlocked(unlocked + 1);
        } else setJustUnlocked(null);
        setRound(r);
        setPhase("idle");
        setScreen("explore");
        return;
      }
      setGroupRound(gr);
      setRound(r);
      startRound(r);
      return;
    }
    if (r >= roundsThisStage) {
      if (mode === "story") {
        if (day.special === "civilWar") {
          const back = statsRef.current.harmony >= 50;
          setBuaBack(back);
        }
        setScreen("dayEnd");
      } else finish();
      return;
    }
    setRound(r);
    startRound(r);
  }

  function finish() {
    const s = statsRef.current;
    if (mode === "story") {
      setEnding(s.izzat <= 0 ? GROUNDED : pickEnding(s.misinfo, s.harmony, buaBack || !buaOut, naniSaved));
      setScreen("ending");
    } else {
      if (mode === "endless") {
        const best = Number(localStorage.getItem("fmt-endless-best") || 0);
        if (s.score > best) localStorage.setItem("fmt-endless-best", String(s.score));
      }
      setScreen("result");
    }
    setPhase("idle");
  }

  // ───────────────────────── mode starts ─────────────────────────

  function resetAll(m: Mode) {
    statsRef.current = { ...START };
    setStats({ ...START });
    recentRef.current = [];
    usedRef.current = [];
    setMode(m);
    setRound(0);
    setDayIdx(0);
    setMessages([]);
    setGrades([]);
    setFlagTotals({ found: 0, total: 0 });
    setGameOver(false);
    setBuaOut(false);
    setBuaBack(false);
    setNaniSaved(false);
    setEnding(null);
    setAiCount(0);
    setCurrent(null);
    setGroupIdx(0);
    setUnlocked(1);
    setGroupRound(0);
    setJustUnlocked(null);
  }

  function startStory() {
    resetAll("story");
    // ?day=N jumps to a chapter (handy for demos/testing)
    const jump = Number(new URLSearchParams(window.location.search).get("day"));
    if (jump >= 1 && jump <= DAYS.length) setDayIdx(jump - 1);
    setScreen("dayIntro");
  }

  function startDaily() {
    resetAll("daily");
    const rng = mulberry32(todaySeed().seed);
    const pool = [...playablePool()];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    dailyRef.current = pool.slice(0, DAILY_ROUNDS);
    setScreen("chat");
    setTimeout(() => {
      push({ kind: "system", text: `📅 Daily Forward Check · ${todaySeed().label} · same 5 forwards for everyone` });
      startRound(0, "daily", 0);
    }, 50);
  }

  function startEndless() {
    resetAll("endless");
    setScreen("explore");
  }

  function openGroup(i: number) {
    const g = GROUPS[i];
    setGroupIdx(i);
    setGroupRound(0);
    setMessages([]);
    setJustUnlocked(null);
    setScreen("chat");
    setTimeout(() => {
      push({ kind: "system", text: `${g.emoji} ${g.name.toUpperCase()} · survive ${GROUP_ROUNDS} forwards` });
      startRound(round, "endless", 0, i);
    }, 50);
  }

  function openDayChat() {
    setMessages([]);
    setRound(0);
    setScreen("chat");
    setTimeout(() => {
      push({ kind: "system", text: `DAY ${day.day} · ${day.title.toUpperCase()}` });
      if (day.special === "civilWar" && buaOut) push({ kind: "event", text: "Pinky Bua left the group" });
      startRound(0, "story", dayIdx);
    }, 50);
  }

  function nextDay() {
    const ni = dayIdx + 1;
    if (ni >= DAYS.length) {
      finish();
      return;
    }
    setDayIdx(ni);
    setScreen("dayIntro");
  }

  // ───────────────────────── render ─────────────────────────

  return (
    <main className="flex-1 flex items-center justify-center sm:p-6">
      <div
        className={`relative w-full max-w-[430px] h-[100dvh] sm:h-[880px] sm:max-h-[calc(100dvh-3rem)] sm:rounded-[2.4rem] sm:border-[10px] sm:border-[#1b2226] sm:shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] overflow-hidden bg-wa-bg flex flex-col ${shake ? "shake" : ""}`}
      >
        {screen === "title" && <TitleScreen onStory={startStory} onDaily={startDaily} onEndless={startEndless} />}
        {screen === "dayIntro" && <DayIntro dayIdx={dayIdx} onOpen={openDayChat} stats={stats} />}
        {screen === "chat" && (
          <ChatScreen
            mode={mode}
            dayLabel={
              mode === "story"
                ? `Day ${day.day}/7`
                : mode === "daily"
                  ? `Daily ${Math.min(round + 1, DAILY_ROUNDS)}/${DAILY_ROUNDS}`
                  : `${Math.min(groupRound + 1, GROUP_ROUNDS)}/${GROUP_ROUNDS}`
            }
            group={mode === "endless" ? GROUPS[groupIdx] : GROUPS[0]}
            nextLabel={
              mode === "endless" && groupRound + 1 >= GROUP_ROUNDS
                ? groupIdx === unlocked - 1 && unlocked < GROUPS.length
                  ? `Group survived! Unlock ${GROUPS[unlocked].emoji} ➜`
                  : "Back to chats ➜"
                : undefined
            }
            stats={stats}
            messages={messages}
            current={current}
            tapped={tapped}
            setTapped={setTapped}
            phase={phase}
            typing={typing}
            timeLeft={timeLeft}
            tones={isNaniRound ? NANI_TONES : TONES}
            onChoose={(t) => choose(t)}
            onNext={next}
            gameOver={gameOver}
            buaOut={buaOut && !buaBack}
            bottomRef={bottomRef}
            onQuit={() => (mode === "endless" && !gameOver && phase !== "resolving" ? setScreen("explore") : setScreen("title"))}
            isLast={round + 1 >= roundsThisStage}
            pageFlags={pageTapped.size}
            onOpenLink={() => {
              setReached((n) => Math.max(n, 1));
              setLinkOpen(true);
            }}
          />
        )}
        {screen === "dayEnd" && (
          <DayEnd
            dayIdx={dayIdx}
            stats={stats}
            buaBack={buaBack}
            naniSaved={naniSaved}
            onNext={nextDay}
          />
        )}
        {screen === "ending" && ending && (
          <EndingScreen ending={ending} stats={stats} flags={flagTotals} aiCount={aiCount} onAgain={startStory} onDaily={startDaily} onEndless={startEndless} />
        )}
        {screen === "explore" && (
          <ExploreScreen stats={stats} unlocked={unlocked} justUnlocked={justUnlocked} onOpen={openGroup} onEnd={finish} onHome={() => setScreen("title")} />
        )}
        {screen === "result" && (
          <ResultScreen mode={mode} stats={stats} grades={grades} flags={flagTotals} rounds={grades.length} unlocked={unlocked} onAgain={startEndless} onHome={() => setScreen("title")} />
        )}
        {linkOpen && current?.link && phase === "tapping" && (
          <LinkPageView
            link={current.link}
            tapped={pageTapped}
            onTap={(k) =>
              setPageTapped((prev) => {
                const n = new Set(prev);
                if (!n.delete(k)) n.add(k);
                return n;
              })
            }
            onReach={(n) => setReached((x) => Math.max(x, n))}
            onClose={() => setLinkOpen(false)}
            onSubmit={() => choose(current.isFake ? "scammed" : "enrolled")}
          />
        )}
        {callOpen && <NaniCall onDone={() => callDone.current?.()} />}
      </div>
    </main>
  );
}

// ═════════════════════════ Screens ═════════════════════════

function TitleScreen({ onStory, onDaily, onEndless }: { onStory: () => void; onDaily: () => void; onEndless: () => void }) {
  const [how, setHow] = useState(false);
  return (
    <div className="flex-1 chat-bg flex flex-col items-center justify-center px-7 text-center overflow-y-auto scroll-thin py-10">
      <div className="fade-up text-6xl mb-3">📱</div>
      <p className="fade-up text-wa-muted italic text-sm" style={{ animationDelay: "0.1s" }}>
        ↪↪ Forwarded many times
      </p>
      <h1 className="fade-up text-4xl font-black tracking-tight mt-2 leading-none" style={{ animationDelay: "0.15s" }}>
        Forwarded
        <br />
        <span className="text-wa-green">Many Times</span>
      </h1>
      <p className="fade-up mt-5 text-[15px] text-wa-text/85 leading-relaxed" style={{ animationDelay: "0.25s" }}>
        Nani turns <b>75</b> in 7 days. The whole family is coming.
        <br />
        But the family WhatsApp group is drowning in fake forwards.
        <br />
        <span className="text-wa-green font-semibold">Save the group before the party.</span>
      </p>

      <div className="fade-up w-full mt-8 space-y-3" style={{ animationDelay: "0.35s" }}>
        <button onClick={onStory} className="w-full rounded-2xl bg-wa-green text-[#0b141a] font-bold py-4 text-lg hover:brightness-110 active:scale-[0.98] transition">
          📖 Story · Nani&apos;s 75th
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={onDaily} className="rounded-2xl bg-wa-panel border border-white/10 py-3 font-semibold hover:bg-[#2a3942] active:scale-[0.98] transition">
            📅 Daily Check
          </button>
          <button onClick={onEndless} className="rounded-2xl bg-wa-panel border border-white/10 py-3 font-semibold hover:bg-[#2a3942] active:scale-[0.98] transition">
            ♾️ Endless
          </button>
        </div>
        <button onClick={() => setHow((h) => !h)} className="text-wa-muted text-sm underline underline-offset-4 pt-1">
          {how ? "Hide" : "How to play"}
        </button>
      </div>

      {how && (
        <div className="fade-up mt-4 text-left text-sm bg-wa-panel/80 rounded-2xl p-4 space-y-2 border border-white/5">
          <p>1. A forward arrives. <b>Tap the parts that look suspicious</b> 🚩</p>
          <p>2. Choose how to reply — politely, savage, meme, 👍 or ignore.</p>
          <p>3. Got a link? <b>Open it</b> and look for the trap. Submit a scam and the whole group will roast you 🪤</p>
          <p>4. Watch three meters:</p>
          <p className="pl-3">☣️ <b>Misinformation</b> — hits 100, the group falls.</p>
          <p className="pl-3">❤️ <b>Harmony</b> — hits 0, the family stops talking to you.</p>
          <p className="pl-3">🛡️ <b>Izzat</b> — your reputation. Hits 0, Papa takes your phone.</p>
          <p className="text-wa-muted">Careful: some forwards and some forms are GENUINE. Debunking the truth costs you trust.</p>
        </div>
      )}
      <p className="mt-8 text-[11px] text-wa-muted">Built in 6 hours at LARPATHON 2026 · AI-generated forwards & family replies</p>
    </div>
  );
}

function DayIntro({ dayIdx, onOpen, stats }: { dayIdx: number; onOpen: () => void; stats: typeof START }) {
  const d = DAYS[dayIdx];
  return (
    <div className="flex-1 flex flex-col justify-center px-7 bg-gradient-to-b from-[#0b141a] to-[#0f2a22]">
      <p className="fade-up text-wa-green font-mono text-sm tracking-[0.3em]">DAY {d.day} / 7</p>
      <h2 className="fade-up text-4xl font-black mt-2 leading-tight" style={{ animationDelay: "0.1s" }}>
        {d.title}
      </h2>
      <p className="fade-up text-wa-muted text-xs mt-1" style={{ animationDelay: "0.15s" }}>
        {7 - d.day} day{7 - d.day === 1 ? "" : "s"} until Nani&apos;s 75th 🎂
      </p>
      <div className="mt-6 space-y-3">
        {d.intro.map((l, i) => (
          <p key={i} className="fade-up text-[16px] leading-relaxed text-wa-text/90" style={{ animationDelay: `${0.4 + i * 0.6}s` }}>
            {l}
          </p>
        ))}
      </div>
      <div className="fade-up mt-7 rounded-2xl bg-wa-panel p-4 border border-white/5" style={{ animationDelay: `${0.5 + d.intro.length * 0.6}s` }}>
        <p className="text-xs text-wa-muted mb-1">💬 Private chat · {CAST.mummy.emoji} Mummy</p>
        <p className="text-[15px]">{d.mummyHint}</p>
      </div>
      {dayIdx > 0 && (
        <div className="fade-up mt-4 flex gap-4 text-sm text-wa-muted" style={{ animationDelay: `${0.6 + d.intro.length * 0.6}s` }}>
          <span>☣️ {stats.misinfo}</span>
          <span>❤️ {stats.harmony}</span>
          <span>🛡️ {stats.izzat}</span>
          <span>⭐ {stats.score}</span>
        </div>
      )}
      <button
        onClick={onOpen}
        className="fade-up mt-8 w-full rounded-2xl bg-wa-green text-[#0b141a] font-bold py-4 text-lg hover:brightness-110 active:scale-[0.98] transition"
        style={{ animationDelay: `${0.8 + d.intro.length * 0.6}s` }}
      >
        Open WhatsApp ➜
      </button>
    </div>
  );
}

function Meter({ label, value, color, danger }: { label: string; value: number; color: string; danger: boolean }) {
  return (
    <div className="flex-1">
      <div className="flex justify-between text-[11px] text-wa-muted mb-0.5">
        <span>{label}</span>
        <span className={danger ? "text-red-400 font-bold" : ""}>{value}</span>
      </div>
      <div className="h-2 rounded-full bg-black/40 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

function ChatScreen(props: {
  mode: Mode;
  dayLabel: string;
  stats: typeof START;
  messages: Msg[];
  current: Forward | null;
  tapped: Set<number>;
  setTapped: (s: Set<number>) => void;
  phase: Phase;
  typing: CharacterId | null;
  timeLeft: number | null;
  tones: { tone: Tone; label: string; hint: string }[];
  onChoose: (t: Tone) => void;
  onNext: () => void;
  gameOver: boolean;
  buaOut: boolean;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  onQuit: () => void;
  isLast: boolean;
  group: (typeof GROUPS)[number];
  nextLabel?: string;
  pageFlags: number;
  onOpenLink: () => void;
}) {
  const { stats, messages, current, tapped, setTapped, phase, typing, timeLeft, tones, bottomRef, onNext, gameOver, isLast, mode, onChoose, onQuit, buaOut, dayLabel } = props;
  const { group, nextLabel, pageFlags, onOpenLink } = props;
  const members = group.members
    .filter((c) => !(buaOut && c === "pinkyBua"))
    .map((c) => CAST[c].name)
    .join(", ");

  const toggle = (i: number) => {
    if (phase !== "tapping") return;
    const n = new Set(tapped);
    if (n.has(i)) n.delete(i);
    else n.add(i);
    setTapped(n);
  };

  return (
    <>
      {/* Header */}
      <div className="bg-wa-panel px-3 pt-3 pb-2 shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={onQuit} className="text-wa-muted text-xl px-1" aria-label="Back to menu">
            ←
          </button>
          <div className="w-10 h-10 rounded-full bg-[#6a7175] flex items-center justify-center text-xl">{group.emoji}</div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold leading-tight truncate">{group.name}</p>
            <p className="text-xs text-wa-muted truncate">
              {typing ? (
                <span className="text-wa-green">{typing === "you" ? "You are" : `${CAST[typing].name} is`} typing…</span>
              ) : (
                members + ", You"
              )}
            </p>
          </div>
          <span className="text-[11px] font-mono bg-black/30 rounded-full px-2 py-1 text-wa-green whitespace-nowrap">{dayLabel}</span>
        </div>
        <div className="flex gap-3 mt-2 items-end">
          <Meter label="☣️ Misinfo" value={stats.misinfo} color="linear-gradient(90deg,#f59e0b,#ef4444)" danger={stats.misinfo >= 75} />
          <Meter label="❤️ Harmony" value={stats.harmony} color="linear-gradient(90deg,#ec4899,#25d366)" danger={stats.harmony <= 25} />
          <Meter label="🛡️ Izzat" value={stats.izzat} color="linear-gradient(90deg,#f97316,#38bdf8)" danger={stats.izzat <= 30} />
          <div className="text-right">
            <p className="text-[11px] text-wa-muted">⭐ Score</p>
            <p className="font-bold text-sm leading-none mt-0.5">{stats.score}</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto chat-bg px-3 py-3 space-y-2 scroll-thin">
        {messages.map((m) => (
          <MessageRow key={m.id} m={m} current={current} tapped={tapped} phase={phase} onTap={toggle} onOpenLink={onOpenLink} />
        ))}
        {typing && typing !== "you" && (
          <div className="fade-up flex">
            <div className="bg-wa-in rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1">
              <span className="dot w-2 h-2 rounded-full bg-wa-muted" />
              <span className="dot w-2 h-2 rounded-full bg-wa-muted" />
              <span className="dot w-2 h-2 rounded-full bg-wa-muted" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Action bar */}
      <div className="bg-wa-panel shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-black/30">
        {phase === "tapping" && (
          <>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-wa-muted">
                Tap suspicious parts 🚩 <span className="text-wa-text">({tapped.size + pageFlags} marked)</span> · then reply
              </span>
              {timeLeft !== null && (
                <span className={`font-mono font-bold ${timeLeft <= 8 ? "text-red-400 animate-pulse" : "text-amber-300"}`}>⏱ {timeLeft}s</span>
              )}
            </div>
            {current?.link && (
              <button onClick={onOpenLink} className="w-full mb-2 rounded-xl bg-sky-500 text-[#0b141a] font-bold py-2.5 hover:brightness-110 active:scale-[0.98] transition">
                🔗 {pageFlags ? `Open the link again (🚩 ${pageFlags})` : "Open the link and check"}
              </button>
            )}
            <div className={`grid gap-2 ${tones.length === 3 ? "grid-cols-1" : "grid-cols-2"}`}>
              {tones.map((t, i) => (
                <button
                  key={t.tone}
                  onClick={() => onChoose(t.tone)}
                  className={`rounded-xl bg-[#2a3942] hover:bg-[#33454f] active:scale-[0.97] transition px-3 py-2 text-left ${
                    tones.length === 5 && i === 4 ? "col-span-2" : ""
                  }`}
                >
                  <span className="block text-sm font-semibold">{t.label}</span>
                  <span className="block text-[11px] text-wa-muted">{t.hint}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {(phase === "loading" || phase === "resolving" || phase === "idle") && (
          <div className="h-[52px] flex items-center justify-center text-wa-muted text-sm">
            {phase === "loading" ? "New message incoming…" : "…"}
          </div>
        )}
        {phase === "verdict" && (
          <button
            onClick={onNext}
            className={`w-full rounded-xl font-bold py-3 transition active:scale-[0.98] ${
              gameOver ? "bg-red-500 text-white" : "bg-wa-green text-[#0b141a] hover:brightness-110"
            }`}
          >
            {gameOver
              ? stats.izzat <= 0
                ? "Papa is holding out his hand… ➜"
                : "The group has fallen… see what happened ➜"
              : nextLabel
                ? nextLabel
                : isLast && mode !== "endless"
                ? "End of day ➜"
                : "Next forward ➜"}
          </button>
        )}
      </div>
    </>
  );
}

function MessageRow({
  m,
  current,
  tapped,
  phase,
  onTap,
  onOpenLink,
}: {
  m: Msg;
  current: Forward | null;
  tapped: Set<number>;
  phase: Phase;
  onTap: (i: number) => void;
  onOpenLink: () => void;
}) {
  if (m.kind === "system")
    return (
      <div className="fade-up flex justify-center">
        <span className="text-[11px] font-mono tracking-wide bg-[#182229] text-[#ffd279] rounded-lg px-3 py-1.5 text-center">{m.text}</span>
      </div>
    );
  if (m.kind === "event")
    return (
      <div className="fade-up flex justify-center">
        <span className="text-xs bg-[#182229] text-wa-muted rounded-lg px-3 py-1.5 text-center">{m.text}</span>
      </div>
    );
  if (m.kind === "verdict" && m.verdict) return <VerdictCard v={m.verdict} />;

  const c = m.from ? CAST[m.from] : null;
  const mine = m.from === "you";

  if (m.kind === "forward" && m.forward) {
    const f = m.forward;
    const live = current?.id === f.id && !m.revealed;
    const tSet = live ? tapped : new Set(m.tapped ?? []);
    return (
      <div className="fade-up flex">
        <div className="max-w-[88%] bg-wa-in rounded-2xl rounded-tl-sm px-3 py-2 shadow">
          <p className="text-[13px] font-semibold" style={{ color: c?.color }}>
            {c?.emoji} {c?.name}
          </p>
          <p className="text-[11px] italic text-wa-muted flex items-center gap-1">
            ↪↪ Forwarded many times
            {f.source === "ai" && <span className="not-italic ml-1 rounded bg-purple-500/20 text-purple-300 px-1">✨ AI</span>}
          </p>
          <p className="text-[15px] leading-relaxed mt-1">
            {f.chunks.map((ch, i) => {
              const isT = tSet.has(i);
              let cls = "";
              if (live) {
                cls = isT
                  ? "bg-red-500/30 underline decoration-red-400 decoration-2 underline-offset-4 rounded"
                  : "hover:bg-white/10 rounded cursor-pointer";
              } else if (m.revealed) {
                if (ch.flag && isT) cls = "bg-green-500/25 rounded";
                else if (ch.flag && !isT) cls = "bg-red-500/25 rounded underline decoration-dotted decoration-red-400";
                else if (!ch.flag && isT) cls = "bg-amber-400/20 line-through decoration-amber-300 rounded";
              }
              return (
                <span
                  key={i}
                  onClick={() => live && phase === "tapping" && onTap(i)}
                  className={`transition-colors ${cls} ${live ? "select-none" : ""}`}
                  title={m.revealed && ch.flag ? ch.flag : undefined}
                >
                  {isT && live ? "🚩" : ""}
                  {ch.t}
                </span>
              );
            })}
          </p>
          {f.link && (
            <button
              disabled={!live || phase !== "tapping"}
              onClick={onOpenLink}
              className="mt-2 w-full rounded-lg bg-black/25 border-l-4 border-sky-400 px-3 py-2 text-left enabled:hover:bg-black/40"
            >
              <span className="block text-[14px] font-semibold truncate">{f.link.org}</span>
              <span className="block text-[12px] text-sky-300 truncate">🔗 {f.link.url}</span>
            </button>
          )}
          <p className="text-[10px] text-wa-muted text-right mt-0.5">{live ? "tap to flag" : "✓✓"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`fade-up flex ${mine ? "justify-end" : ""}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 shadow ${
          mine ? "bg-wa-out rounded-tr-sm" : "bg-wa-in rounded-tl-sm"
        }`}
      >
        {!mine && c && (
          <p className="text-[13px] font-semibold" style={{ color: c.color }}>
            {c.emoji} {c.name}
          </p>
        )}
        {m.meme && <MemeImage meme={m.meme} />}
        {m.text && <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{m.text}</p>}
        <p className="text-[10px] text-wa-muted text-right">{mine ? "✓✓" : ""}</p>
      </div>
    </div>
  );
}

function VerdictCard({ v }: { v: Verdict }) {
  const head = v.scammed
    ? "🪤 You got scammed"
    : v.grade === "perfect" ? "🎯 Perfect call" : v.grade === "ok" ? (v.isFake ? "👍 Right call" : "👍 Fair enough") : v.isFake ? "😬 It spread" : "😬 That was TRUE";
  const tone = v.grade === "perfect" ? "border-green-500/50" : v.grade === "ok" ? "border-amber-400/40" : "border-red-500/50";
  return (
    <div className={`fade-up mx-1 my-2 rounded-2xl bg-[#111b21]/95 border ${tone} p-3`}>
      <div className="flex items-center justify-between">
        <p className="font-bold">{head}</p>
        <span className={`text-xs font-mono px-2 py-0.5 rounded-full ${v.isFake ? "bg-red-500/20 text-red-300" : "bg-green-500/20 text-green-300"}`}>
          {v.scammed ? "SCAM" : v.isFake ? "FAKE" : "REAL"}
        </span>
      </div>
      {v.isFake && (
        <p className="text-xs text-wa-muted mt-1">
          🚩 {v.total ? `Caught ${v.found}/${v.total} red flags` : "You called it without opening the link"}{v.wrong ? ` · ${v.wrong} false alarm${v.wrong > 1 ? "s" : ""}` : ""}
        </p>
      )}
      {!v.isFake && v.wrong > 0 && <p className="text-xs text-wa-muted mt-1">🚩 {v.wrong} false alarm{v.wrong > 1 ? "s" : ""}</p>}
      <p className="text-[13px] mt-2 leading-relaxed">{v.explanation}</p>
      {v.missed.length > 0 && (
        <ul className="mt-2 space-y-1">
          {v.missed.map((r, i) => (
            <li key={i} className="text-[12px] text-red-300">
              • Missed: {r}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-3 mt-2 text-xs font-mono">
        <span className={v.dMisinfo > 0 ? "text-red-400" : "text-green-400"}>
          ☣️ {v.dMisinfo > 0 ? "+" : ""}
          {v.dMisinfo}
        </span>
        <span className={v.dHarmony < 0 ? "text-red-400" : "text-green-400"}>
          ❤️ {v.dHarmony > 0 ? "+" : ""}
          {v.dHarmony}
        </span>
        {v.dIzzat !== 0 && (
          <span className={v.dIzzat < 0 ? "text-red-400" : "text-green-400"}>
            🛡️ {v.dIzzat > 0 ? "+" : ""}
            {v.dIzzat}
          </span>
        )}
        <span className="text-amber-300">⭐ +{v.points}</span>
      </div>
    </div>
  );
}

function NaniCall({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setConnected(true), 1800);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!connected || shown >= NANI_CALL.length) return;
    const t = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 400 : 1900);
    return () => clearTimeout(t);
  }, [connected, shown]);
  const done = shown >= NANI_CALL.length;
  return (
    <div className="absolute inset-0 z-20 bg-gradient-to-b from-[#0d2620] to-[#05100d] flex flex-col items-center px-6 pt-14 pb-8">
      <div className={`text-7xl ${connected ? "" : "ring"}`}>👵</div>
      <p className="mt-3 text-2xl font-semibold">Nani</p>
      <p className="text-wa-muted text-sm">{connected ? `0${Math.floor((4 + shown * 19) / 60)}:${String((4 + shown * 19) % 60).padStart(2, "0")}` : "Ringing…"}</p>
      <div className="flex-1 w-full mt-8 space-y-3 overflow-y-auto scroll-thin">
        {NANI_CALL.slice(0, shown).map((l, i) => (
          <div key={i} className={`fade-up flex ${l.from === "you" ? "justify-end" : ""}`}>
            <p className={`max-w-[85%] rounded-2xl px-4 py-2 text-[15px] ${l.from === "you" ? "bg-wa-out" : "bg-wa-panel"}`}>
              {l.from === "nani" ? "👵 " : ""}
              {l.text}
            </p>
          </div>
        ))}
      </div>
      <button
        onClick={onDone}
        disabled={!done}
        className={`mt-4 w-16 h-16 rounded-full text-2xl transition ${done ? "bg-red-500 hover:brightness-110" : "bg-red-500/30"}`}
        aria-label="End call"
      >
        📞
      </button>
      <p className="text-xs text-wa-muted mt-2">{done ? "End call" : ""}</p>
    </div>
  );
}

function DayEnd({ dayIdx, stats, buaBack, naniSaved, onNext }: { dayIdx: number; stats: typeof START; buaBack: boolean; naniSaved: boolean; onNext: () => void }) {
  const d = DAYS[dayIdx];
  let note = "";
  if (d.special === "civilWar")
    note = buaBack
      ? "You added Pinky Bua back to the group. She typed: “Only for Nani's birthday. 🙄❤️”"
      : "You tried to add Pinky Bua back. She declined. Harmony was too low. 💔";
  if (d.special === "nani")
    note = naniSaved
      ? "Nani is back on her tablets. Tomorrow you're taking her to Dr. Mehta. 🌸"
      : "Nani said “ok beta” — but you're not sure she's taking her tablets. 😟";
  const nextLabel = dayIdx + 1 >= DAYS.length ? "Go to Nani's party 🎂" : `Day ${d.day + 1} ➜`;
  return (
    <div className="flex-1 flex flex-col justify-center px-7 bg-gradient-to-b from-[#0b141a] to-[#14202a]">
      <p className="fade-up text-wa-muted font-mono text-sm tracking-[0.3em]">END OF DAY {d.day}</p>
      <h2 className="fade-up text-3xl font-black mt-2">{d.title}</h2>
      {note && <p className="fade-up mt-5 text-[16px] leading-relaxed" style={{ animationDelay: "0.2s" }}>{note}</p>}
      <div className="fade-up mt-6 grid grid-cols-4 gap-2 text-center" style={{ animationDelay: "0.3s" }}>
        <Stat label="Misinfo" value={`☣️ ${stats.misinfo}`} />
        <Stat label="Harmony" value={`❤️ ${stats.harmony}`} />
        <Stat label="Izzat" value={`🛡️ ${stats.izzat}`} />
        <Stat label="Score" value={`⭐ ${stats.score}`} />
      </div>
      <p className="fade-up mt-6 text-sm text-wa-muted" style={{ animationDelay: "0.4s" }}>
        {6 - d.day > 0 ? `${7 - d.day - 1} more day${7 - d.day - 1 === 1 ? "" : "s"} until the party.` : "Tomorrow is the party."}
      </p>
      <button onClick={onNext} className="fade-up mt-8 w-full rounded-2xl bg-wa-green text-[#0b141a] font-bold py-4 text-lg hover:brightness-110" style={{ animationDelay: "0.5s" }}>
        {nextLabel}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-wa-panel py-3">
      <p className="font-bold">{value}</p>
      <p className="text-[10px] text-wa-muted mt-0.5">{label}</p>
    </div>
  );
}

function EndingScreen({
  ending,
  stats,
  flags,
  aiCount,
  onAgain,
  onDaily,
  onEndless,
}: {
  ending: Ending;
  stats: typeof START;
  flags: { found: number; total: number };
  aiCount: number;
  onAgain: () => void;
  onDaily: () => void;
  onEndless: () => void;
}) {
  const golden = ending.id === "golden";
  const base = 0.4;
  return (
    <div className={`flex-1 overflow-y-auto scroll-thin px-7 py-10 ${golden ? "bg-gradient-to-b from-[#1d2a12] via-[#0b141a] to-[#0b141a]" : "bg-wa-bg"}`}>
      <p className="fade-up text-wa-muted font-mono text-sm tracking-[0.3em]">DAY 7 · NANI&apos;S 75TH 🎂</p>
      <div className="fade-up text-6xl mt-4" style={{ animationDelay: "0.2s" }}>{ending.emoji}</div>
      <h2 className="fade-up text-3xl font-black mt-2" style={{ animationDelay: "0.3s" }}>{ending.title}</h2>
      <div className="mt-5 space-y-3">
        {ending.lines.map((l, i) => (
          <p key={i} className="fade-up text-[16px] leading-relaxed" style={{ animationDelay: `${base + 0.3 + i * 1.1}s` }}>
            {l}
          </p>
        ))}
      </div>
      {golden && (
        <div className="fade-up mt-6 rounded-2xl rounded-tl-sm bg-wa-in p-3 border border-wa-green/30" style={{ animationDelay: `${base + ending.lines.length * 1.1}s` }}>
          <p className="text-[13px] font-semibold" style={{ color: CAST.papa.color }}>
            👨 Papa → Office Group
          </p>
          <p className="text-[11px] italic text-wa-green">↪↪ Forwarded many times</p>
          <p className="text-[15px] mt-1">
            ⚠️ Never pay a “processing fee” to claim a prize. Never share your OTP. Report fraud on 1930. — Chintu (my son 😎)
          </p>
        </div>
      )}
      <div className="fade-up mt-7 grid grid-cols-4 gap-2 text-center" style={{ animationDelay: `${base + 0.5 + ending.lines.length * 1.1}s` }}>
        <Stat label="Misinfo" value={`☣️ ${stats.misinfo}`} />
        <Stat label="Harmony" value={`❤️ ${stats.harmony}`} />
        <Stat label="Izzat" value={`🛡️ ${stats.izzat}`} />
        <Stat label="Score" value={`⭐ ${stats.score}`} />
      </div>
      <p className="fade-up text-xs text-wa-muted mt-3 text-center" style={{ animationDelay: `${base + 0.6 + ending.lines.length * 1.1}s` }}>
        🚩 {flags.found}/{flags.total} red flags caught · {aiCount} AI-generated moments
      </p>
      <p className="fade-up mt-6 text-center italic text-wa-text/80" style={{ animationDelay: `${base + 0.7 + ending.lines.length * 1.1}s` }}>
        “Misinformation spreads through love. So can the truth.”
      </p>
      <div className="fade-up mt-6 space-y-3" style={{ animationDelay: `${base + 0.8 + ending.lines.length * 1.1}s` }}>
        <button onClick={onAgain} className="w-full rounded-2xl bg-wa-green text-[#0b141a] font-bold py-4 hover:brightness-110">
          {golden ? "Play again 🔁" : "Ok, one more try 🔁"}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={onDaily} className="rounded-2xl bg-wa-panel py-3 font-semibold">📅 Daily</button>
          <button onClick={onEndless} className="rounded-2xl bg-wa-panel py-3 font-semibold">♾️ Endless</button>
        </div>
      </div>
    </div>
  );
}

function ResultScreen({
  mode,
  stats,
  grades,
  flags,
  rounds,
  unlocked,
  onAgain,
  onHome,
}: {
  mode: Mode;
  stats: typeof START;
  grades: Verdict["grade"][];
  flags: { found: number; total: number };
  rounds: number;
  unlocked: number;
  onAgain: () => void;
  onHome: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [best] = useState(() => (typeof window === "undefined" ? 0 : Number(localStorage.getItem("fmt-endless-best") || 0)));
  const row = grades.map((g) => (g === "perfect" ? "🟩" : g === "ok" ? "🟨" : "🟥")).join("");
  const grounded = stats.izzat <= 0;
  const fell = stats.misinfo >= 100 || stats.harmony <= 0;
  const share =
    mode === "daily"
      ? `Forwarded Many Times · Daily ${todaySeed().label}\n${row}\n🚩 ${flags.found}/${flags.total} red flags · ⭐ ${stats.score}\n☣️ ${stats.misinfo} ❤️ ${stats.harmony} 🛡️ ${stats.izzat}`
      : `Forwarded Many Times · Endless\nSurvived ${rounds} forwards · unlocked ${unlocked}/${GROUPS.length} groups · ⭐ ${stats.score}\n${row}`;
  const url = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="flex-1 flex flex-col justify-center px-7 chat-bg">
      <p className="fade-up text-wa-muted font-mono text-sm tracking-[0.3em]">{mode === "daily" ? "DAILY CHECK" : "ENDLESS"}</p>
      <h2 className="fade-up text-3xl font-black mt-2">
        {grounded ? "Papa took your phone 📵" : mode === "endless" ? (fell ? (stats.harmony <= 0 ? "You were removed from the group 🚪" : "The group has fallen ☣️") : "Run over") : "Done for today ✅"}
      </h2>
      {mode === "endless" && (
        <p className="fade-up mt-3 text-sm text-wa-muted">
          Groups unlocked: {GROUPS.slice(0, unlocked).map((g) => g.emoji).join(" ")} {unlocked}/{GROUPS.length}
        </p>
      )}
      <p className="fade-up text-3xl mt-5 tracking-wider break-all">{row}</p>
      <div className="fade-up mt-5 grid grid-cols-3 gap-2 text-center">
        <Stat label="Score" value={`⭐ ${stats.score}`} />
        <Stat label="Red flags" value={`🚩 ${flags.found}/${flags.total}`} />
        <Stat label={mode === "endless" ? "Best" : "Harmony"} value={mode === "endless" ? `🏆 ${Math.max(best, stats.score)}` : `❤️ ${stats.harmony}`} />
      </div>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(`${share}\n${url}`);
            setCopied(true);
          } catch {}
        }}
        className="fade-up mt-6 w-full rounded-2xl bg-wa-panel border border-white/10 py-3 font-semibold"
      >
        {copied ? "Copied! Forward it 😄" : "📤 Share result (forward it many times)"}
      </button>
      <button onClick={onAgain} className="fade-up mt-3 w-full rounded-2xl bg-wa-green text-[#0b141a] font-bold py-4 text-lg hover:brightness-110">
        {mode === "endless" ? "Ok, one more try 🔁" : "Play Endless ♾️"}
      </button>
      <button onClick={onHome} className="fade-up mt-3 text-wa-muted text-sm underline underline-offset-4">
        Back to menu
      </button>
    </div>
  );
}

function ExploreScreen({
  stats,
  unlocked,
  justUnlocked,
  onOpen,
  onEnd,
  onHome,
}: {
  stats: typeof START;
  unlocked: number;
  justUnlocked: GroupId | null;
  onOpen: (i: number) => void;
  onEnd: () => void;
  onHome: () => void;
}) {
  const unread = [3, 5, 2, 7];
  const previews: Record<GroupId, string> = {
    family: "Bade Papa: 🌸 Good Morning Ji 🌸…",
    society: "Gupta Ji: 📢 IMPORTANT NOTICE…",
    college: "Bunty: bro trust me this coin 🚀…",
    office: "Manager Sir: Fwd from CEO: urgent…",
  };
  return (
    <>
      <div className="bg-wa-panel px-4 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between">
          <button onClick={onHome} className="text-wa-muted text-xl" aria-label="Back to menu">
            ←
          </button>
          <p className="text-xl font-bold flex-1 ml-3">Chats</p>
          <span className="text-[11px] font-mono bg-black/30 rounded-full px-2 py-1 text-wa-green">♾️ Endless</span>
        </div>
        <div className="flex gap-3 mt-3 items-end">
          <Meter label="☣️ Misinfo" value={stats.misinfo} color="linear-gradient(90deg,#f59e0b,#ef4444)" danger={stats.misinfo >= 75} />
          <Meter label="❤️ Harmony" value={stats.harmony} color="linear-gradient(90deg,#ec4899,#25d366)" danger={stats.harmony <= 25} />
          <Meter label="🛡️ Izzat" value={stats.izzat} color="linear-gradient(90deg,#f97316,#38bdf8)" danger={stats.izzat <= 30} />
          <div className="text-right">
            <p className="text-[11px] text-wa-muted">⭐ Score</p>
            <p className="font-bold text-sm leading-none mt-0.5">{stats.score}</p>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto bg-wa-bg scroll-thin">
        {justUnlocked && (
          <div className="fade-up mx-3 mt-3 rounded-xl bg-wa-green/15 border border-wa-green/40 px-3 py-2 text-sm">
            🔓 You were added to <b>{GROUPS.find((g) => g.id === justUnlocked)?.name}</b>. New group, new kind of fake.
          </div>
        )}
        <p className="px-4 pt-4 pb-1 text-xs text-wa-muted">
          Survive {GROUP_ROUNDS} forwards in a group to get added to the next one. Your meters carry over.
        </p>
        {GROUPS.map((g, i) => {
          const locked = i >= unlocked;
          return (
            <button
              key={g.id}
              disabled={locked}
              onClick={() => onOpen(i)}
              className={`fade-up w-full flex items-center gap-3 px-4 py-3 text-left border-b border-white/5 transition ${
                locked ? "opacity-45 cursor-not-allowed" : "hover:bg-wa-panel/70 active:bg-wa-panel"
              } ${justUnlocked === g.id ? "bg-wa-green/10" : ""}`}
              style={{ animationDelay: `${i * 0.07}s` }}
            >
              <div className="w-12 h-12 rounded-full bg-[#6a7175] flex items-center justify-center text-2xl shrink-0">{locked ? "🔒" : g.emoji}</div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between gap-2">
                  <p className="font-semibold truncate">{g.name}</p>
                  {!locked && <span className="text-[11px] text-wa-green shrink-0">now</span>}
                </div>
                <div className="flex justify-between gap-2 mt-0.5">
                  <p className="text-sm text-wa-muted truncate">
                    {locked ? `Survive ${GROUPS[i - 1].emoji} ${GROUPS[i - 1].name} to unlock` : previews[g.id]}
                  </p>
                  {!locked && (
                    <span className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-wa-green text-[#0b141a] text-[11px] font-bold flex items-center justify-center">
                      {unread[i]}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-wa-muted/80 mt-0.5 truncate">{g.blurb}</p>
              </div>
            </button>
          );
        })}
      </div>
      <div className="bg-wa-panel shrink-0 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button onClick={onEnd} className="w-full rounded-xl bg-[#2a3942] hover:bg-[#33454f] py-3 font-semibold">
          End run & see score
        </button>
      </div>
    </>
  );
}
