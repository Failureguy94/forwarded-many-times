"use client";

import { useState } from "react";
import { Button, Icon, IconButton } from "@/components/ui";
import type { LinkPage } from "@/lib/types";

const LOOK: Record<LinkPage["look"], string> = {
  form: "#4a4fa3",
  payment: "#1a5fb4",
  offer: "#1f6f5c",
  kyc: "#37474f",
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
  const color = LOOK[link.look];
  const s = link.steps[step];
  const last = step === link.steps.length - 1;
  const left = s.items.filter((it, i) => it.kind === "field" && !filled.has(`${step}:${i}`)).length;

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
      <div className="absolute inset-0 z-20 bg-wa-panel flex flex-col justify-center px-6">
        <p className="enter whitespace-pre-line text-[22px] leading-snug">{s.later}</p>
        <Button onClick={() => setSkipping(false)} className="mt-8">
          Open the page again
        </Button>
      </div>
    );

  const urlOn = tapped.has("url");
  return (
    <div role="dialog" aria-label={`Linked page: ${link.org}`} className="sheet absolute inset-0 z-20 flex flex-col bg-white text-wa-text">
      {/* Address bar */}
      <div className="shrink-0 bg-wa-soft pl-1 pr-3 py-1.5 flex items-center gap-1 border-b border-wa-line">
        <IconButton icon="close" label="Close page" onClick={onClose} />
        <button
          onClick={() => onTap("url")}
          aria-pressed={urlOn}
          className={`flex-1 min-w-0 min-h-10 rounded-full px-3.5 text-left text-[14px] flex items-center gap-2 transition-colors ${urlOn ? "bg-[#fbd5d1] text-[#8c1d17]" : "bg-white"}`}
        >
          <Icon name={urlOn ? "flag" : "lock"} size={15} />
          <span className="truncate">{link.url}</span>
        </button>
      </div>

      <div key={step} className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        <div className="px-5 py-3 text-white text-[15px] font-medium" style={{ background: color }}>
          {link.org}
        </div>
        <div className="px-5 pt-5 pb-6">
          {link.steps.length > 1 && <p className="text-[13px] text-wa-muted">Page {step + 1}</p>}
          <h3 className="text-[23px] font-medium leading-tight">{s.title}</h3>
          <div className="mt-3">
            {s.items.map((it, i) => {
              const key = `${step}:${i}`;
              const on = tapped.has(key);
              const full = filled.has(key);
              return (
                <div key={key} className="py-1.5">
                  <button
                    onClick={() => onTap(key)}
                    aria-pressed={on}
                    className={`flex w-[calc(100%+1rem)] -mx-2 px-2 py-2 rounded text-left text-[15.5px] leading-snug gap-2 transition-colors ${on ? "bg-[#fbd5d1] text-[#8c1d17]" : "hover:bg-wa-soft"}`}
                  >
                    {on && <Icon name="flag" size={17} className="mt-0.5" />}
                    <span>{it.t}</span>
                  </button>
                  {it.kind === "field" && (
                    <button
                      onClick={() => setFilled((f) => new Set(f).add(key))}
                      className={`block w-full min-h-11 rounded border px-3 text-left text-[15px] transition-colors ${full ? "border-[#8a979e]" : "border-[#c3cbd0] text-wa-muted hover:border-[#8a979e]"}`}
                    >
                      {full ? it.fill : "Tap to fill"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-5 text-[12.5px] text-wa-muted">Pretend page inside the game. Nothing you do here is sent anywhere.</p>
        </div>
      </div>

      <div className="shrink-0 bg-white border-t border-wa-line px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-[13px] text-wa-muted mb-2" aria-live="polite">
          {tapped.size ? `${tapped.size} marked on this link` : "Tap any line that feels wrong."}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose} className="px-3 leading-tight">
            {tapped.size ? "Leave and tell them" : "Back to chat"}
          </Button>
          <button
            onClick={advance}
            disabled={left > 0}
            className="min-h-12 rounded-md text-white text-[15px] font-medium leading-tight px-3 transition-opacity disabled:opacity-45"
            style={{ background: color }}
          >
            {left ? `Fill ${left} more` : s.cta}
          </button>
        </div>
      </div>
    </div>
  );
}
