"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { CAST } from "@/lib/story";
import type { CharacterId, GroupId } from "@/lib/types";

const PATHS = {
  back: "M19 12H5M12 19l-7-7 7-7",
  close: "M18 6L6 18M6 6l12 12",
  chevron: "M9 6l6 6-6 6",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  flag: "M5 21V4M5 4h13l-3 4.5 3 4.5H5",
  link: "M10 13.5a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 6.600M14 10.500a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17.400",
  phone: "M21 16.500v3a1.500 1.500 0 0 1-1.700 1.500A17 17 0 0 1 3 4.700 1.500 1.500 0 0 1 4.500 3h3L9.500 8 7.500 9.500a13 13 0 0 0 7 7l1.500-2z",
  forward: "M13 6l6 6-6 6M19 12H9a5 5 0 0 0-5 5v1",
  checks: "M2 12.500l4 4 8.500-9M11 16l.5.5 9-9",
  check: "M5 12.500l4.500 4.500L19 7",
  message: "M4 5h16v11H10l-5 4v-4H4z",
  flame: "M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.700 2.200C10.500 8.500 10.500 5.500 12 3z",
  image: "M4 5h16v14H4zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15 9.200h.01",
  thumb: "M7 11v9H4v-9zM7 11l4-7c1.500 0 2.500 1 2 3l-.6 3H19a1.500 1.500 0 0 1 1.500 1.800l-1.200 6.700A1.800 1.800 0 0 1 17.500 20H7",
  mute: "M6 9a6 6 0 0 1 9.500-4.900M18 9.500c0 4 2 6.500 2 6.500H9M4 16s1.500-1.700 1.900-4.500M10 19.500a2.200 2.200 0 0 0 4 0M4 4l16 16",
  users: "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2 .8 3.500 2.600 3.500 5.500",
  building: "M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3",
  cap: "M12 5L2 10l10 5 10-5zM6 12.500V17c3.500 2.500 8.500 2.500 12 0v-4.500",
  briefcase: "M3 8h18v12H3zM9 8V5h6v3M3 13h18",
  calendar: "M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7",
  repeat: "M17 3l3.500 3.500L17 10M4 11V9.500a3 3 0 0 1 3-3h13M7 21l-3.500-3.500L7 14M20 13v1.500a3 3 0 0 1-3 3H4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.500V12l3 2",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

export function Avatar({ who, size = 28 }: { who: CharacterId; size?: number }) {
  const c = CAST[who];
  return (
    <span aria-hidden className="shrink-0 rounded-full flex items-center justify-center text-white font-medium select-none" style={{ width: size, height: size, fontSize: size * 0.38, background: c.color }}>
      {initials(c.name)}
    </span>
  );
}

export function IconAvatar({ icon, color, size = 48 }: { icon: IconName; color: string; size?: number }) {
  return (
    <span aria-hidden className="shrink-0 rounded-full flex items-center justify-center text-white" style={{ width: size, height: size, background: color }}>
      <Icon name={icon} size={size * 0.5} />
    </span>
  );
}

export const GROUP_LOOK: Record<GroupId, { icon: IconName; color: string }> = {
  family: { icon: "users", color: "#b45309" },
  society: { icon: "building", color: "#1f6fa8" },
  college: { icon: "cap", color: "#6b4fc8" },
  office: { icon: "briefcase", color: "#4b5b64" },
};

export type Stats = { misinfo: number; harmony: number; izzat: number; score: number };
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** The last change to a value, shown for a moment and then faded out by CSS. */
function useDelta(value: number) {
  const [prev, setPrev] = useState(value);
  const [delta, setDelta] = useState(0);
  if (value !== prev) {
    setPrev(value);
    setDelta(value - prev);
  }
  return delta;
}

function Meter({ label, value, danger, badWhenUp }: { label: string; value: number; danger: boolean; badWhenUp?: boolean }) {
  const delta = useDelta(value);
  const bad = badWhenUp ? delta > 0 : delta < 0;
  return (
    <div className="flex-1 min-w-0" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="flex items-baseline gap-1 text-[12px] leading-4">
        <span className="text-wa-muted">{label}</span>
        <span className={`tabular-nums font-medium ${danger ? "text-wa-danger" : ""}`}>{value}</span>
        {delta !== 0 && (
          <span key={value} className={`delta tabular-nums ${bad ? "text-wa-danger" : "text-wa-green"}`}>
            {signed(delta)}
          </span>
        )}
      </div>
      <div className="mt-1 h-1 rounded-full bg-wa-line overflow-hidden">
        <div className={`h-full origin-left transition-transform duration-500 ${danger ? "bg-wa-danger" : badWhenUp ? "bg-amber-600" : "bg-wa-green"}`} style={{ transform: `scaleX(${value / 100})` }} />
      </div>
    </div>
  );
}

export function StatsBar({ stats }: { stats: Stats }) {
  return (
    <div className="flex gap-3 px-4 py-2 bg-wa-panel border-b border-wa-line shrink-0">
      <Meter label="Misinfo" value={stats.misinfo} danger={stats.misinfo >= 75} badWhenUp />
      <Meter label="Harmony" value={stats.harmony} danger={stats.harmony <= 25} />
      <Meter label="Izzat" value={stats.izzat} danger={stats.izzat <= 30} />
      <div className="text-[12px] leading-4 text-right">
        <p className="text-wa-muted">Score</p>
        <p className="font-medium tabular-nums">{stats.score}</p>
      </div>
    </div>
  );
}

export function StatRows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="border-y border-wa-line divide-y divide-wa-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between py-2.5 text-[15px]">
          <dt className="text-wa-muted">{k}</dt>
          <dd className="font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const VARIANTS = {
  primary: "bg-wa-green text-white hover:bg-[#006e5a]",
  secondary: "bg-wa-panel text-wa-green border border-[#c9d1d5] hover:bg-wa-soft",
  danger: "bg-wa-danger text-white hover:bg-[#98201a]",
};
export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      {...p}
      className={`w-full min-h-12 rounded-full px-5 text-[15px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.985] flex items-center justify-center gap-2 ${VARIANTS[variant]} ${className}`}
    />
  );
}

export function IconButton({ icon, label, onClick, autoFocus }: { icon: IconName; label: string; onClick: () => void; autoFocus?: boolean }) {
  return (
    <button onClick={onClick} aria-label={label} autoFocus={autoFocus} className="w-10 h-10 rounded-full flex items-center justify-center text-wa-muted hover:bg-wa-soft transition-colors shrink-0">
      <Icon name={icon} size={22} />
    </button>
  );
}

/** White footer that holds a screen's main actions. */
export function Footer({ children }: { children: ReactNode }) {
  return <div className="shrink-0 bg-wa-panel border-t border-wa-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>;
}
