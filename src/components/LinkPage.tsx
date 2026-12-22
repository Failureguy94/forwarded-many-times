"use client";

import { useState } from "react";
import type { LinkPage } from "@/lib/types";

const LOOK: Record<LinkPage["look"], { bar: string; bg: string; btn: string; icon: string }> = {
  form: { bar: "bg-violet-600", bg: "bg-violet-50", btn: "bg-violet-600", icon: "📝" },
  payment: { bar: "bg-blue-600", bg: "bg-blue-50", btn: "bg-blue-600", icon: "💳" },
  offer: { bar: "bg-teal-600", bg: "bg-teal-50", btn: "bg-teal-600", icon: "📄" },
  kyc: { bar: "bg-slate-700", bg: "bg-slate-100", btn: "bg-slate-700", icon: "🪪" },
};

/**
 * The page behind a link. Everything is pretend: fields fill themselves with
 * made-up data when tapped, there are no real inputs, and nothing is sent.
 */
export function LinkPageView({
  link,
  tapped,
  onTap,
  onReach,
  onClose,
  onSubmit,
}: {
  link: LinkPage;
  tapped: Set<string>;
  onTap: (key: string) => void;
  onReach: (steps: number) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const [step, setStep] = useState(0);
  const [filled, setFilled] = useState<Set<string>>(new Set());
  const [skipping, setSkipping] = useState(false);
  const look = LOOK[link.look];
  const s = link.steps[step];
  const last = step === link.steps.length - 1;
  const left = s.items.filter((it, i) => it.kind === "field" && !filled.has(`${step}:${i}`)).length;

  const mark = (key: string) =>
    tapped.has(key) ? "bg-red-200 text-red-900 underline decoration-red-500 decoration-2 underline-offset-4" : "hover:bg-black/5";

  function advance() {
    if (left) return;
    if (last) {
      onSubmit();
      return;
    }
    const n = step + 1;
    setStep(n);
    onReach(n + 1);
    setSkipping(!!link.steps[n].later);
  }

  if (skipping)
    return (
      <div className="absolute inset-0 z-20 bg-[#070b0e] flex flex-col items-center justify-center px-8 text-center">
        <p className="fade-up text-5xl mb-5">⏳</p>
        <p className="fade-up whitespace-pre-line text-lg leading-relaxed" style={{ animationDelay: "0.3s" }}>
          {s.later}
        </p>
        <button onClick={() => setSkipping(false)} className="fade-up mt-8 rounded-2xl bg-wa-green text-[#0b141a] font-bold px-8 py-3" style={{ animationDelay: "0.9s" }}>
          Open the page again ➜
        </button>
      </div>
    );

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white text-slate-900">
      {/* Address bar */}
      <div className="shrink-0 bg-[#202c33] text-wa-text px-2 py-2 flex items-center gap-2">
        <button onClick={onClose} className="px-2 text-xl text-wa-muted" aria-label="Close page">
          ✕
        </button>
        <button
          onClick={() => onTap("url")}
          aria-pressed={tapped.has("url")}
          className={`flex-1 min-w-0 truncate rounded-full px-3 py-1.5 text-left text-[13px] font-mono ${tapped.has("url") ? "bg-red-500/40" : "bg-black/30"}`}
        >
          {tapped.has("url") ? "🚩 " : "🔒 "}
          {link.url}
        </button>
      </div>

      <div key={step} className={`flex-1 overflow-y-auto px-4 pb-6 ${look.bg}`}>
        <div className={`-mx-4 h-3 ${look.bar}`} />
        <div className="fade-up mt-4 rounded-xl bg-white border border-slate-200 p-4">
          <p className="text-xs text-slate-500">
            {look.icon} {link.org}
          </p>
          <h3 className="text-xl font-bold mt-1 leading-tight">{s.title}</h3>
          {link.steps.length > 1 && <p className="text-[11px] text-slate-400 mt-1">Page {step + 1}</p>}
        </div>

        {s.items.map((it, i) => {
          const key = `${step}:${i}`;
          const label = (
            <button onClick={() => onTap(key)} aria-pressed={tapped.has(key)} className={`block text-left text-[15px] leading-snug rounded px-1 -mx-1 ${mark(key)}`}>
              {tapped.has(key) ? "🚩 " : ""}
              {it.t}
            </button>
          );
          return (
            <div key={key} className="fade-up mt-3 rounded-xl bg-white border border-slate-200 px-4 py-3" style={{ animationDelay: `${0.05 * i}s` }}>
              {label}
              {it.kind === "field" && (
                <button
                  onClick={() => setFilled((f) => new Set(f).add(key))}
                  className={`mt-2 block w-full border-b-2 pb-1 text-left text-[15px] ${filled.has(key) ? "border-slate-400 text-slate-900" : "border-slate-200 text-slate-400"}`}
                >
                  {filled.has(key) ? it.fill : "Tap to fill"}
                </button>
              )}
            </div>
          );
        })}
        <p className="mt-4 text-center text-[11px] text-slate-500">Pretend page inside the game. Nothing you do here is sent anywhere.</p>
      </div>

      <div className="shrink-0 bg-white border-t border-slate-200 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-[12px] text-slate-500 mb-2 text-center">
          {tapped.size ? `🚩 ${tapped.size} marked on this link` : "Tap any line that feels wrong 🚩"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onClose} className="rounded-xl border-2 border-red-500 text-red-600 font-bold py-2.5 active:scale-[0.98]">
            {tapped.size ? "🚨 Get out & tell them" : "← Back to chat"}
          </button>
          <button onClick={advance} disabled={left > 0} className={`rounded-xl text-white font-bold py-2.5 px-2 active:scale-[0.98] disabled:opacity-40 ${look.btn}`}>
            {left ? `Fill ${left} more` : s.cta}
          </button>
        </div>
      </div>
    </div>
  );
}
