"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LinkPageView } from "@/components/LinkPage";
import { MemeImage } from "@/components/Meme";
import { Avatar, Button, Footer, GROUP_LOOK, Icon, IconAvatar, IconButton, StatRows, StatsBar, signed, type IconName, type Stats } from "@/components/ui";
import { CAST, DAYS, GROUNDED, GROUPS, NANI_CALL, pickEnding, type Ending } from "@/lib/story";
import { curatedForGroup, getCurated, playablePool } from "@/lib/forwards";
import { clamp, flattenLink, mulberry32, scoreRound, todaySeed } from "@/lib/scoring";
import { fallbackReply } from "@/lib/fallback";
import type { CharacterId, ChatMsg, Forward, GroupId, ReplyResult, Tone, Verdict } from "@/lib/types";

type Mode = "story" | "daily" | "endless";
type Screen = "title" | "dayIntro" | "chat" | "dayEnd" | "ending" | "result" | "explore";
type Phase = "idle" | "loading" | "tapping" | "resolving" | "verdict";
type Msg = ChatMsg & { tapped?: number[]; revealed?: boolean; at?: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clock = () => new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const uid = () => Math.random().toString(36).slice(2, 10);
const fwdText = (f: Forward) => f.chunks.map((c) => c.t).join("");

const START: Stats = { misinfo: 30, harmony: 70, izzat: 100, score: 0 };
const LINK_CHANCE = 0.4; // share of Endless forwards that open a page
const DAILY_ROUNDS = 5;
const GROUP_ROUNDS = 4; // forwards to survive in a group before the next one unlocks

type ToneOption = { tone: Tone; icon: IconName; label: string; hint: string };
const TONES: ToneOption[] = [
  { tone: "polite", icon: "message", label: "Politely debunk", hint: "Correct them kindly" },
  { tone: "savage", icon: "flame", label: "Roast it", hint: "Effective, but rude" },
  { tone: "meme", icon: "image", label: "Meme reply", hint: "Funny, weak debunk" },
  { tone: "like", icon: "thumb", label: "Seems legit", hint: "Approve it" },
  { tone: "ignore", icon: "mute", label: "Ignore", hint: "Stay out of it" },
];
const NANI_TONES: ToneOption[] = [
  { tone: "links", icon: "link", label: "Send fact-check links", hint: "Facts, in English" },
  { tone: "savage", icon: "flame", label: "“Nani, this is FAKE!”", hint: "Be blunt" },
  { tone: "call", icon: "phone", label: "Call Nani", hint: "Talk to her" },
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

  const day = DAYS[dayIdx];
  const roundsThisStage = mode === "story" ? day.rounds : mode === "daily" ? DAILY_ROUNDS : Infinity;
  const isNaniRound = mode === "story" && day.special === "nani";

  const push = useCallback((m: Omit<Msg, "id">) => {
    const msg = { ...m, id: uid(), at: clock() } as Msg;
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
      push({ kind: "event", text: "Too slow. Papa already clicked the link." });
      setShake(true);
      setTimeout(() => setShake(false), 800);
      await sleep(700);
    }

    if (tone === "scammed") {
      push({ kind: "event", text: `You submitted the form and lost ${f.link?.loss ?? "money"}` });
      setShake(true);
      setTimeout(() => setShake(false), 800);
      await sleep(900);
    } else if (tone === "enrolled") {
      push({ kind: "event", text: "You filled in the form" });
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
    if (tone === "call") push({ kind: "event", text: "Voice call with Nani, 2 min" });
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
      push({ kind: "event", text: "Pinky Bua left" });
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
      push({ kind: "system", text: `Daily Check, ${todaySeed().label}. Same 5 forwards for everyone.` });
      startRound(0, "daily", 0);
    }, 50);
  }

  function startEndless() {
    resetAll("endless");
    setScreen("explore");
  }

  function openGroup(i: number) {
    setGroupIdx(i);
    setGroupRound(0);
    setMessages([]);
    setJustUnlocked(null);
    setScreen("chat");
    setTimeout(() => {
      push({ kind: "system", text: `You were added. Survive ${GROUP_ROUNDS} forwards.` });
      startRound(round, "endless", 0, i);
    }, 50);
  }

  function openDayChat() {
    setMessages([]);
    setRound(0);
    setScreen("chat");
    setTimeout(() => {
      push({ kind: "system", text: `Day ${day.day}: ${day.title}` });
      if (day.special === "civilWar" && buaOut) push({ kind: "event", text: "Pinky Bua left" });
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
        className={`relative w-full max-w-[430px] h-[100dvh] sm:h-[880px] sm:max-h-[calc(100dvh-3rem)] sm:rounded-[20px] sm:border sm:border-[#bdb9b0] sm:shadow-[0_2px_10px_rgba(11,20,26,0.12)] overflow-hidden bg-wa-panel flex flex-col ${shake ? "shake" : ""}`}
      >
        {screen === "title" && <TitleScreen onStory={startStory} onDaily={startDaily} onEndless={startEndless} />}
        {screen === "dayIntro" && <DayIntro dayIdx={dayIdx} onOpen={openDayChat} onHome={() => setScreen("title")} stats={stats} />}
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
                  ? `Group survived. Join ${GROUPS[unlocked].name}`
                  : "Back to chats"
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

function ChatRow({ avatar, title, preview, meta, badge, onClick, disabled }: { avatar: React.ReactNode; title: string; preview: string; meta?: string; badge?: number; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className={`w-full flex items-center gap-3 pl-4 text-left transition-colors ${disabled ? "opacity-55 cursor-not-allowed" : "hover:bg-wa-soft active:bg-wa-line"}`}>
      {avatar}
      <span className="flex-1 min-w-0 border-b border-wa-line py-3.5 pr-4">
        <span className="flex justify-between gap-2 items-baseline">
          <span className="text-[16px] font-medium truncate">{title}</span>
          {meta && <span className={`text-[12px] shrink-0 ${badge ? "text-wa-green font-medium" : "text-wa-muted"}`}>{meta}</span>}
        </span>
        <span className="flex justify-between gap-3 mt-0.5 items-start">
          <span className="text-[14px] leading-snug text-wa-muted line-clamp-2">{preview}</span>
          {!!badge && <span className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-wa-green text-white text-[12px] font-medium flex items-center justify-center">{badge}</span>}
        </span>
      </span>
    </button>
  );
}

function TitleScreen({ onStory, onDaily, onEndless }: { onStory: () => void; onDaily: () => void; onEndless: () => void }) {
  const [how, setHow] = useState(false);
  return (
    <div className="relative flex-1 min-h-0 flex flex-col bg-wa-panel">
      <div className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-4 pt-8 pb-6">
          <p className="flex items-center gap-1 text-[13px] italic text-wa-muted">
            <Icon name="forward" size={15} /> Forwarded many times
          </p>
          <h1 className="mt-1 text-[34px] leading-[1.1] font-medium tracking-[-0.01em] text-wa-green">Forwarded Many Times</h1>
          <p className="mt-4 text-[16px] leading-relaxed">
            Nani turns 75 in 7 days and the whole family is coming. But the family group is drowning in fake forwards. Save the group before the party.
          </p>
        </div>
        <p className="px-4 pb-1 text-[14px] font-medium text-wa-muted">Chats</p>
        <ChatRow onClick={onStory} avatar={<IconAvatar {...GROUP_LOOK.family} />} title="Sharma Parivaar 🙏" preview="Story mode. Seven days, one family, and Bade Papa is typing…" meta="now" badge={47} />
        <ChatRow onClick={onDaily} avatar={<IconAvatar icon="calendar" color="#1f6fa8" />} title="Daily Check" preview="The same 5 forwards for everyone, new every day." meta="Today" />
        <ChatRow onClick={onEndless} avatar={<IconAvatar icon="repeat" color="#6b4fc8" />} title="Endless" preview="Family, society, college, office. See how long you last." />
        <p className="px-4 py-5 text-[12px] leading-relaxed text-wa-muted">Built in 6 hours at LARPATHON 2026. New forwards and family replies are written by AI.</p>
      </div>
      <Footer>
        <Button onClick={onStory}>Start the story</Button>
        <button onClick={() => setHow(true)} className="mt-1 w-full min-h-11 text-[15px] font-medium text-wa-green">
          How to play
        </button>
      </Footer>
      {how && (
        <div className="absolute inset-0 z-20 bg-black/40 flex items-end" onClick={() => setHow(false)} onKeyDown={(e) => e.key === "Escape" && setHow(false)}>
          <div role="dialog" aria-modal="true" aria-label="How to play" onClick={(e) => e.stopPropagation()} className="sheet w-full max-h-[90%] overflow-y-auto bg-wa-panel rounded-t-2xl px-4 pt-3 pb-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-medium">How to play</h2>
              <IconButton icon="close" label="Close" onClick={() => setHow(false)} autoFocus />
            </div>
            <ol className="mt-2 space-y-2.5 text-[15px] leading-relaxed list-decimal pl-5 marker:text-wa-muted">
              <li>A forward arrives. Tap the parts that look suspicious.</li>
              <li>If there is a link, open it and look for the trap. Submit a scam and the whole group will roast you.</li>
              <li>Choose how to reply: politely, with a roast, a meme, a thumbs up, or not at all.</li>
            </ol>
            <dl className="mt-4 border-t border-wa-line pt-3 space-y-2 text-[15px] leading-snug">
              <div><dt className="inline font-medium">Misinfo </dt><dd className="inline text-wa-muted">reaches 100 and the group falls.</dd></div>
              <div><dt className="inline font-medium">Harmony </dt><dd className="inline text-wa-muted">reaches 0 and the family stops talking to you.</dd></div>
              <div><dt className="inline font-medium">Izzat </dt><dd className="inline text-wa-muted">is your reputation. At 0, Papa takes your phone.</dd></div>
            </dl>
            <p className="mt-4 text-[15px] leading-relaxed">Some forwards and some forms are genuine. Debunking the truth costs you trust.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function DayIntro({ dayIdx, onOpen, onHome, stats }: { dayIdx: number; onOpen: () => void; onHome: () => void; stats: Stats }) {
  const d = DAYS[dayIdx];
  const left = 7 - d.day;
  return (
    <>
      <div className="bg-wa-panel pl-1 pr-4 py-2 shrink-0 flex items-center gap-2 border-b border-wa-line">
        <IconButton icon="back" label="Back to menu" onClick={onHome} />
        <Avatar who="mummy" size={40} />
        <div>
          <p className="font-medium leading-tight">Mummy</p>
          <p className="text-[13px] text-wa-muted">online</p>
        </div>
      </div>
      {dayIdx > 0 && <StatsBar stats={stats} />}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin chat-bg px-4 py-4">
        <Chip>
          Day {d.day} of 7 · {left} day{left === 1 ? "" : "s"} until Nani&apos;s 75th
        </Chip>
        <div className="enter mt-4 rounded-lg bg-[#fff7dc] px-4 py-4 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
          <h2 className="text-[24px] leading-tight font-medium">{d.title}</h2>
          {d.intro.map((l, i) => (
            <p key={i} className="mt-2.5 text-[16px] leading-relaxed">
              {l}
            </p>
          ))}
        </div>
        <div className="enter mt-4 flex pl-2" style={{ animationDelay: "0.25s" }}>
          <div className="bubble tail-in bg-wa-in max-w-[88%] px-3 py-2">
            <p className="text-[15px] leading-relaxed">{d.mummyHint}</p>
          </div>
        </div>
      </div>
      <Footer>
        <Button onClick={onOpen}>Open the family group</Button>
      </Footer>
    </>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <div className="enter flex justify-center py-1">
      <span className="text-[12.5px] leading-snug bg-white text-wa-muted rounded-lg px-3 py-1.5 text-center shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">{children}</span>
    </div>
  );
}

function ChatScreen(props: {
  mode: Mode;
  dayLabel: string;
  stats: Stats;
  messages: Msg[];
  current: Forward | null;
  tapped: Set<number>;
  setTapped: (s: Set<number>) => void;
  phase: Phase;
  typing: CharacterId | null;
  timeLeft: number | null;
  tones: ToneOption[];
  onChoose: (t: Tone) => void;
  onNext: () => void;
  gameOver: boolean;
  buaOut: boolean;
  onQuit: () => void;
  isLast: boolean;
  group: (typeof GROUPS)[number];
  nextLabel?: string;
  pageFlags: number;
  onOpenLink: () => void;
}) {
  const { stats, messages, current, tapped, setTapped, phase, typing, timeLeft, tones, onNext, gameOver, isLast, mode, onChoose, onQuit, buaOut, dayLabel } = props;
  const { group, nextLabel, pageFlags, onOpenLink } = props;
  const members = group.members
    .filter((c) => !(buaOut && c === "pinkyBua"))
    .map((c) => CAST[c].name)
    .join(", ");

  // Follow new messages unless the player has scrolled up to re-read.
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTop = useRef(0);
  const last = messages[messages.length - 1];
  const important = last?.kind === "forward" || last?.kind === "verdict" ? last.id : null;
  useEffect(() => {
    if (important) stick.current = true;
  }, [important]);
  useEffect(() => {
    const el = listRef.current;
    if (!el || !stick.current) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: calm ? "auto" : "smooth" });
  }, [messages, typing]);
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    // The reply area changes height between phases; keep the newest message in view.
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toggle = (i: number) => {
    if (phase !== "tapping") return;
    const n = new Set(tapped);
    if (!n.delete(i)) n.add(i);
    setTapped(n);
  };
  const marked = tapped.size + pageFlags;
  const replying = phase === "tapping" || phase === "resolving";

  return (
    <>
      <div className="bg-wa-panel pl-1 pr-4 py-2 shrink-0 flex items-center gap-2">
        <IconButton icon="back" label="Back" onClick={onQuit} />
        <IconAvatar {...GROUP_LOOK[group.id]} size={40} />
        <div className="flex-1 min-w-0">
          <p className="font-medium leading-tight truncate">{group.name}</p>
          <p className="text-[13px] text-wa-muted truncate" aria-live="polite">
            {typing ? <span className="text-wa-green">{typing === "you" ? "You are" : `${CAST[typing].name} is`} typing…</span> : members + ", You"}
          </p>
        </div>
        <span className="text-[13px] text-wa-muted whitespace-nowrap tabular-nums">{dayLabel}</span>
      </div>
      <StatsBar stats={stats} />

      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          if (near) stick.current = true;
          else if (el.scrollTop < lastTop.current) stick.current = false;
          lastTop.current = el.scrollTop;
        }}
        className="flex-1 min-h-0 overflow-y-auto chat-bg px-3 py-3 scroll-thin"
      >
        {messages.map((m, i) => {
          const p = messages[i - 1];
          const first = !(p && (p.kind === "msg" || p.kind === "forward") && p.from === m.from);
          return <MessageRow key={m.id} m={m} first={first} live={phase === "tapping" && m.kind === "forward" && current?.id === m.forward?.id && !m.revealed} tapped={tapped} onTap={toggle} onOpenLink={onOpenLink} />;
        })}
        {typing && typing !== "you" && (
          <div className="enter flex gap-2.5 mt-2.5">
            <Avatar who={typing} />
            <div className="bubble tail-in bg-wa-in px-3.5 h-9 flex items-center gap-1">
              <span className="dot w-1.5 h-1.5 rounded-full bg-wa-muted" />
              <span className="dot w-1.5 h-1.5 rounded-full bg-wa-muted" />
              <span className="dot w-1.5 h-1.5 rounded-full bg-wa-muted" />
            </div>
          </div>
        )}
      </div>

      <div className="bg-wa-soft shrink-0 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {replying && (
          <div className={`transition-opacity duration-200 ${phase === "resolving" ? "opacity-45" : ""}`}>
            <div className="flex items-center justify-between text-[13px] mb-2 px-1 min-h-5">
              <span className="text-wa-muted">{phase === "resolving" ? "Waiting for the family…" : marked ? `${marked} part${marked === 1 ? "" : "s"} marked. Now choose a reply.` : "Tap what looks suspicious, then reply."}</span>
              {timeLeft !== null && (
                <span className={`flex items-center gap-1 font-medium tabular-nums ${timeLeft <= 8 ? "text-wa-danger" : ""}`}>
                  <Icon name="clock" size={15} /> {timeLeft}s
                </span>
              )}
            </div>
            {current?.link && (
              <button onClick={onOpenLink} disabled={phase !== "tapping"} className="w-full mb-2 min-h-11 rounded-lg bg-wa-green text-white text-[15px] font-medium flex items-center justify-center gap-2 hover:bg-[#006e5a] transition-colors">
                <Icon name="link" size={18} />
                {pageFlags ? `Open the link again (${pageFlags} marked)` : "Open the link and check it"}
              </button>
            )}
            <div className={`grid gap-1.5 ${tones.length === 3 ? "grid-cols-1" : "grid-cols-2"}`}>
              {tones.map((t, i) => (
                <button
                  key={t.tone}
                  disabled={phase !== "tapping"}
                  onClick={() => onChoose(t.tone)}
                  className={`min-h-12 rounded-lg bg-wa-panel px-3 py-1.5 text-left flex items-center gap-2.5 transition-colors enabled:hover:bg-[#e7f3ef] enabled:active:bg-[#d3e9e2] ${tones.length === 5 && i === 4 ? "col-span-2" : ""}`}
                >
                  <Icon name={t.icon} className="text-wa-green" />
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-tight font-medium">{t.label}</span>
                    <span className="block text-[12px] leading-tight mt-0.5 text-wa-muted">{t.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {(phase === "loading" || phase === "idle") && <div className="h-12 rounded-full bg-wa-panel px-5 flex items-center text-wa-muted text-[15px]">Waiting for the next message…</div>}
        {phase === "verdict" && (
          <Button onClick={onNext} variant={gameOver ? "danger" : "primary"}>
            {gameOver ? (stats.izzat <= 0 ? "Papa is holding out his hand…" : "The group has fallen. See what happened") : (nextLabel ?? (isLast && mode !== "endless" ? (mode === "daily" ? "See your result" : "End of day") : "Next forward"))}
          </Button>
        )}
      </div>
    </>
  );
}

function Meta({ at, mine }: { at?: string; mine?: boolean }) {
  return (
    <p className="mt-0.5 flex justify-end items-center gap-1 text-[11px] leading-4 text-wa-muted">
      {at}
      {mine && <Icon name="checks" size={16} className="text-[#1f9bd1]" />}
    </p>
  );
}

function MessageRow({ m, first, live, tapped, onTap, onOpenLink }: { m: Msg; first: boolean; live: boolean; tapped: Set<number>; onTap: (i: number) => void; onOpenLink: () => void }) {
  if (m.kind === "system" || m.kind === "event") return <Chip>{m.text}</Chip>;
  if (m.kind === "verdict" && m.verdict) return <VerdictCard v={m.verdict} />;

  const mine = m.from === "you";
  const c = m.from ? CAST[m.from] : null;
  const f = m.kind === "forward" ? m.forward : undefined;
  const marks = live ? tapped : new Set(m.tapped ?? []);

  return (
    <div className={`enter flex gap-2.5 ${first ? "mt-2.5" : "mt-0.5"} ${mine ? "justify-end pr-1.5" : ""}`}>
      {!mine && m.from && (first ? <Avatar who={m.from} /> : <span className="w-7 shrink-0" />)}
      <div className={`bubble min-w-0 max-w-[84%] px-2.5 pt-1.5 pb-1 ${mine ? "bg-wa-out" : "bg-wa-in"} ${first ? (mine ? "tail-out" : "tail-in") : ""}`}>
        {!mine && c && first && (
          <p className="text-[13px] font-medium" style={{ color: c.color }}>
            {c.name}
          </p>
        )}
        {f && (
          <>
            <p className="text-[12.5px] italic text-wa-muted flex items-center gap-1">
              <Icon name="forward" size={14} /> Forwarded many times
              {f.source === "ai" && <span className="not-italic">· AI-written</span>}
            </p>
            <p className="text-[15.5px] leading-[1.75] mt-0.5 break-words">
              {f.chunks.map((ch, i) => {
                const on = marks.has(i);
                let cls = "";
                if (live) cls = on ? "phrase-live phrase-marked" : "phrase-live";
                else if (m.revealed) {
                  if (ch.flag && on) cls = "bg-[#c5ebd3]";
                  else if (ch.flag) cls = "bg-[#fbd5d1] underline decoration-dotted decoration-wa-danger underline-offset-4";
                  else if (on) cls = "bg-[#fbe9bd] line-through decoration-amber-700";
                }
                return (
                  <span
                    key={i}
                    className={`phrase ${cls}`}
                    title={m.revealed && ch.flag ? ch.flag : undefined}
                    {...(live
                      ? {
                          role: "button",
                          tabIndex: 0,
                          "aria-pressed": on,
                          onClick: () => onTap(i),
                          onKeyDown: (e: React.KeyboardEvent) => {
                            if (e.key !== "Enter" && e.key !== " ") return;
                            e.preventDefault();
                            onTap(i);
                          },
                        }
                      : {})}
                  >
                    {ch.t}
                  </span>
                );
              })}
            </p>
            {f.link && (
              <button disabled={!live} onClick={onOpenLink} className="mt-1.5 w-full rounded-md bg-wa-soft px-3 py-2 text-left flex items-center gap-2 enabled:hover:bg-wa-line transition-colors">
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-medium truncate">{f.link.org}</span>
                  <span className="block text-[13px] text-wa-link truncate">{f.link.url}</span>
                </span>
                {live && <Icon name="chevron" size={18} className="text-wa-muted" />}
              </button>
            )}
          </>
        )}
        {m.meme && <MemeImage meme={m.meme} />}
        {m.text && <p className={`text-[15px] leading-[1.4] whitespace-pre-wrap break-words ${m.meme ? "mt-1.5" : ""}`}>{m.text}</p>}
        <Meta at={m.at} mine={mine} />
      </div>
    </div>
  );
}

function VerdictCard({ v }: { v: Verdict }) {
  const good = v.grade !== "bad";
  const head = v.scammed ? "You got scammed" : v.grade === "perfect" ? "Perfect call" : v.grade === "ok" ? (v.isFake ? "Right call" : "Fair enough") : v.isFake ? "It spread" : "That one was true";
  const alarms = v.wrong ? `${v.wrong} false alarm${v.wrong > 1 ? "s" : ""}` : "";
  const caught = v.isFake ? (v.total ? `Caught ${v.found} of ${v.total} red flags` : "You called it without opening the link") : "";
  const summary = [caught, alarms].filter(Boolean).join(", ");
  const changes: [string, number, boolean][] = [
    ["Misinfo", v.dMisinfo, v.dMisinfo > 0],
    ["Harmony", v.dHarmony, v.dHarmony < 0],
    ["Izzat", v.dIzzat, v.dIzzat < 0],
    ["Score", v.points, v.points < 0],
  ];
  return (
    <div className="enter my-3 rounded-lg bg-white shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className={`text-[18px] font-medium ${good ? "text-wa-green" : "text-wa-danger"}`}>{head}</p>
        <span className={`text-[13px] font-medium px-2 py-0.5 rounded ${v.isFake ? "bg-[#fbd5d1] text-[#8c1d17]" : "bg-[#c5ebd3] text-[#0b5a3c]"}`}>{v.scammed ? "Scam" : v.isFake ? "Fake" : "Real"}</span>
      </div>
      {summary && <p className="text-[13px] text-wa-muted mt-0.5">{summary}</p>}
      <p className="text-[15px] mt-2 leading-relaxed">{v.explanation}</p>
      {v.missed.length > 0 && (
        <div className="mt-2.5 text-[14px] leading-snug">
          <p className="font-medium">You missed</p>
          <ul className="mt-1 space-y-1 list-disc pl-4 marker:text-wa-danger">
            {v.missed.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-2.5 border-t border-wa-line text-[13px]">
        {changes
          .filter(([, n]) => n !== 0)
          .map(([label, n, bad]) => (
            <span key={label} className="text-wa-muted">
              {label} <span className={`font-medium tabular-nums ${bad ? "text-wa-danger" : "text-wa-green"}`}>{signed(n)}</span>
            </span>
          ))}
      </div>
    </div>
  );
}

function NaniCall({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [connected, setConnected] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => setConnected(true), 1800);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    if (!connected || shown >= NANI_CALL.length) return;
    const t = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 400 : 1900);
    return () => clearTimeout(t);
  }, [connected, shown]);
  const done = shown >= NANI_CALL.length;
  const secs = 4 + shown * 19;
  return (
    <div role="dialog" aria-label="Call with Nani" className="absolute inset-0 z-20 bg-[#0b3b33] text-white flex flex-col items-center px-5 pt-10 pb-6">
      <Avatar who="nani" size={88} />
      <p className="mt-3 text-[24px] font-medium">Nani</p>
      <p className="text-[15px] text-white/75 tabular-nums">{connected ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "Ringing…"}</p>
      <div ref={listRef} aria-live="polite" className="flex-1 min-h-0 w-full mt-6 space-y-2 overflow-y-auto scroll-thin text-wa-text">
        {NANI_CALL.slice(0, shown).map((l, i) => (
          <div key={i} className={`enter flex ${l.from === "you" ? "justify-end" : ""}`}>
            <p className={`bubble max-w-[85%] px-3 py-2 text-[15.5px] leading-snug ${l.from === "you" ? "bg-wa-out" : "bg-white"}`}>{l.text}</p>
          </div>
        ))}
      </div>
      <button onClick={onDone} disabled={!done} className="mt-4 w-16 h-16 rounded-full bg-[#d93025] flex items-center justify-center transition-opacity disabled:opacity-35" aria-label="End call">
        <Icon name="phone" size={28} className="rotate-[135deg]" />
      </button>
      <p className="text-[13px] text-white/75 mt-2 h-5">{done ? "End call" : ""}</p>
    </div>
  );
}

const meterRows = (s: Stats): [string, React.ReactNode][] => [
  ["Misinfo", s.misinfo],
  ["Harmony", s.harmony],
  ["Izzat", s.izzat],
  ["Score", s.score],
];

/** Plain white page used between chapters and at the end of a run. */
function Page({ kicker, title, children, footer }: { kicker: string; title: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin bg-wa-panel px-5 pt-10 pb-6">
        <p className="text-[14px] text-wa-muted">{kicker}</p>
        <h2 className="mt-1 text-[30px] leading-[1.15] font-medium tracking-[-0.01em]">{title}</h2>
        {children}
      </div>
      <Footer>{footer}</Footer>
    </>
  );
}

function DayEnd({ dayIdx, stats, buaBack, naniSaved, onNext }: { dayIdx: number; stats: Stats; buaBack: boolean; naniSaved: boolean; onNext: () => void }) {
  const d = DAYS[dayIdx];
  let note = "";
  if (d.special === "civilWar")
    note = buaBack
      ? "You added Pinky Bua back to the group. She typed: “Only for Nani's birthday. 🙄❤️”"
      : "You tried to add Pinky Bua back. She declined. Harmony was too low.";
  if (d.special === "nani")
    note = naniSaved ? "Nani is back on her tablets. Tomorrow you're taking her to Dr. Mehta." : "Nani said “ok beta”, but you're not sure she's taking her tablets.";
  const left = 6 - d.day;
  return (
    <Page
      kicker={`End of day ${d.day}`}
      title={d.title}
      footer={<Button onClick={onNext}>{dayIdx + 1 >= DAYS.length ? "Go to Nani's party" : `Start day ${d.day + 1}`}</Button>}
    >
      {note && <p className="enter mt-4 text-[17px] leading-relaxed">{note}</p>}
      <div className="mt-6">
        <StatRows rows={meterRows(stats)} />
      </div>
      <p className="mt-4 text-[15px] text-wa-muted">{left > 0 ? `${left} more day${left === 1 ? "" : "s"} until the party.` : "Tomorrow is the party."}</p>
    </Page>
  );
}

function EndingScreen({ ending, stats, flags, aiCount, onAgain, onDaily, onEndless }: { ending: Ending; stats: Stats; flags: { found: number; total: number }; aiCount: number; onAgain: () => void; onDaily: () => void; onEndless: () => void }) {
  const golden = ending.id === "golden";
  const after = `${0.15 + ending.lines.length * 0.25}s`;
  return (
    <Page
      kicker="Day 7 · Nani's 75th"
      title={ending.title}
      footer={
        <>
          <Button onClick={onAgain}>{golden ? "Play again" : "Ok, one more try"}</Button>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Button variant="secondary" onClick={onDaily}>Daily Check</Button>
            <Button variant="secondary" onClick={onEndless}>Endless</Button>
          </div>
        </>
      }
    >
      <div className="mt-5 space-y-3">
        {ending.lines.map((l, i) => (
          <p key={i} className="enter text-[17px] leading-relaxed" style={{ animationDelay: `${0.15 + i * 0.25}s` }}>
            {l}
          </p>
        ))}
      </div>
      <div className="enter" style={{ animationDelay: after }}>
        {golden && (
          <div className="chat-bg -mx-5 mt-6 px-5 py-5">
            <div className="bubble tail-in bg-wa-in px-3 pt-1.5 pb-2">
              <p className="text-[13px] font-medium" style={{ color: CAST.papa.color }}>Papa to Office Group</p>
              <p className="text-[12.5px] italic text-wa-muted flex items-center gap-1">
                <Icon name="forward" size={14} /> Forwarded many times
              </p>
              <p className="text-[15px] leading-relaxed mt-1">⚠️ Never pay a “processing fee” to claim a prize. Never share your OTP. Report fraud on 1930. — Chintu (my son 😎)</p>
            </div>
          </div>
        )}
        <div className="mt-6">
          <StatRows rows={[...meterRows(stats), ["Red flags caught", `${flags.found} of ${flags.total}`], ["AI-written moments", aiCount]]} />
        </div>
        <p className="mt-5 text-[16px] leading-relaxed">Misinformation spreads through love. So can the truth.</p>
      </div>
    </Page>
  );
}

function ResultScreen({ mode, stats, grades, flags, rounds, unlocked, onAgain, onHome }: { mode: Mode; stats: Stats; grades: Verdict["grade"][]; flags: { found: number; total: number }; rounds: number; unlocked: number; onAgain: () => void; onHome: () => void }) {
  const [copied, setCopied] = useState(false);
  const [best] = useState(() => (typeof window === "undefined" ? 0 : Number(localStorage.getItem("fmt-endless-best") || 0)));
  const row = grades.map((g) => (g === "perfect" ? "🟩" : g === "ok" ? "🟨" : "🟥")).join("");
  const fell = stats.misinfo >= 100 || stats.harmony <= 0;
  const share =
    mode === "daily"
      ? `Forwarded Many Times · Daily ${todaySeed().label}\n${row}\n🚩 ${flags.found}/${flags.total} red flags · ⭐ ${stats.score}\n☣️ ${stats.misinfo} ❤️ ${stats.harmony} 🛡️ ${stats.izzat}`
      : `Forwarded Many Times · Endless\nSurvived ${rounds} forwards · unlocked ${unlocked}/${GROUPS.length} groups · ⭐ ${stats.score}\n${row}`;
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const title = stats.izzat <= 0 ? "Papa took your phone" : fell ? (stats.harmony <= 0 ? "You were removed from the group" : "The group has fallen") : mode === "endless" ? "Run over" : "Done for today";
  const rows: [string, React.ReactNode][] =
    mode === "endless"
      ? [["Score", stats.score], ["Best", Math.max(best, stats.score)], ["Red flags caught", `${flags.found} of ${flags.total}`], ["Groups unlocked", `${unlocked} of ${GROUPS.length}`]]
      : [["Score", stats.score], ["Red flags caught", `${flags.found} of ${flags.total}`], ["Harmony", stats.harmony]];
  return (
    <Page
      kicker={mode === "daily" ? `Daily Check · ${todaySeed().label}` : "Endless"}
      title={title}
      footer={
        <>
          <Button onClick={onAgain}>{mode === "endless" ? "Ok, one more try" : "Play Endless"}</Button>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${share}\n${url}`);
                setCopied(true);
              } catch {}
            }}
          >
            <Icon name={copied ? "check" : "forward"} size={18} />
            {copied ? "Copied. Now forward it" : "Copy result to share"}
          </Button>
          <button onClick={onHome} className="w-full min-h-11 mt-1 text-[15px] font-medium text-wa-green">
            Back to menu
          </button>
        </>
      }
    >
      {row && <p className="mt-5 text-[28px] leading-tight tracking-wider break-all">{row}</p>}
      <div className="mt-6">
        <StatRows rows={rows} />
      </div>
    </Page>
  );
}

const PREVIEWS: Record<GroupId, string> = {
  family: "Bade Papa: 🌸 Good Morning Ji 🌸…",
  society: "Gupta Ji: 📢 IMPORTANT NOTICE…",
  college: "Bunty: bro trust me this coin 🚀…",
  office: "Manager Sir: Fwd from CEO: urgent…",
};
const UNREAD = [3, 5, 2, 7];

function ExploreScreen({ stats, unlocked, justUnlocked, onOpen, onEnd, onHome }: { stats: Stats; unlocked: number; justUnlocked: GroupId | null; onOpen: (i: number) => void; onEnd: () => void; onHome: () => void }) {
  return (
    <>
      <div className="bg-wa-panel pl-1 pr-4 py-2 shrink-0 flex items-center gap-2">
        <IconButton icon="back" label="Back to menu" onClick={onHome} />
        <h2 className="text-[20px] font-medium">Endless</h2>
      </div>
      <StatsBar stats={stats} />
      <div className="flex-1 min-h-0 overflow-y-auto bg-wa-panel scroll-thin">
        <p className="px-4 py-3 text-[14px] leading-relaxed text-wa-muted">
          {justUnlocked ? (
            <span className="text-wa-text">
              You were added to <b className="font-medium">{GROUPS.find((g) => g.id === justUnlocked)?.name}</b>. New group, new kind of fake.
            </span>
          ) : (
            `Survive ${GROUP_ROUNDS} forwards in a group to get added to the next one. Your meters carry over.`
          )}
        </p>
        {GROUPS.map((g, i) => {
          const locked = i >= unlocked;
          return (
            <ChatRow
              key={g.id}
              disabled={locked}
              onClick={() => onOpen(i)}
              avatar={<IconAvatar icon={locked ? "lock" : GROUP_LOOK[g.id].icon} color={locked ? "#7b8990" : GROUP_LOOK[g.id].color} />}
              title={g.name}
              preview={locked ? `Survive ${GROUPS[i - 1].name} to join` : PREVIEWS[g.id]}
              meta={locked ? undefined : "now"}
              badge={locked ? undefined : UNREAD[i]}
            />
          );
        })}
      </div>
      <Footer>
        <Button variant="secondary" onClick={onEnd}>End run and see score</Button>
      </Footer>
    </>
  );
}
