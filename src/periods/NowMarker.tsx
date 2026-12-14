// The Now marker on the lesson happening now (screen only, never printed), the "Next up" chip and
// the break countdown. Every part follows the theme's period look and can be switched off.

import React, { useEffect, useState } from 'react';
import { clockText, nowLabelText, type NowInfo } from './format';
import type { ClockFormat, PeriodLook } from './look';
import { minutesNow } from '../engine/phoneDay';
import { PERIODS_CSS } from './render';

/** Minutes after midnight, refreshed every `everySec` seconds (only while `active`). */
export function useNowMinutes(active: boolean, everySec: number): number {
  const [now, setNow] = useState(() => minutesNow());
  useEffect(() => {
    if (!active) return;
    setNow(minutesNow());
    const id = window.setInterval(() => setNow(minutesNow()), everySec * 1000);
    return () => window.clearInterval(id);
  }, [active, everySec]);
  return now;
}

/** The marker's colour (amber in the last 5 minutes when switched on). */
export function nowColour(look: PeriodLook, info: NowInfo | null, classColour?: string): string {
  if (info && look.now.amber && info.leftMin <= 5) return '#f59e0b';
  switch (look.now.colour) {
    case 'red':
      return '#dc2626';
    case 'class':
      return classColour ?? 'var(--cls-accent, #dc2626)';
    case 'custom':
      return look.now.customColour;
    default:
      return 'var(--th-today, #c2410c)';
  }
}

function Ring({ progress, text }: { progress: number; text: string }) {
  const c = 2 * Math.PI * 19;
  return (
    <svg className="pt-now-ring" viewBox="0 0 46 46" aria-hidden="true">
      <circle cx="23" cy="23" r="19" fill="#fff" stroke="currentColor" strokeOpacity=".22" strokeWidth="5" />
      <circle
        cx="23"
        cy="23"
        r="19"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeDasharray={c.toFixed(1)}
        strokeDashoffset={(c * progress).toFixed(1)}
        transform="rotate(-90 23 23)"
        strokeLinecap="round"
      />
      <text x="23" y="27.5" textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor">
        {text}
      </text>
    </svg>
  );
}

interface OverlayProps {
  look: PeriodLook;
  info: NowInfo;
  end?: string;
  clock: ClockFormat;
  nowMin: number;
  colour: string;
  /** Show the time label here (false when it sits in the period label). */
  withLabel: boolean;
}

/** Drawn inside the lesson cell or phone card (which must be position: relative). */
export const NowOverlay: React.FC<OverlayProps> = ({ look, info, end, clock, nowMin, colour, withLabel }) => {
  const n = look.now;
  const board = look.style === 'board';
  const text = withLabel ? nowLabelText(info, n.label, end, clock, board) : '';
  const pct = `${(info.progress * 100).toFixed(1)}%`;
  const nowClock = clockText(`${Math.floor(nowMin / 60)}:${String(Math.floor(nowMin % 60)).padStart(2, '0')}`, clock, look.leadingZero);
  return (
    <div
      className={`pt-now pt-now-o-${n.outline}${n.shape === 'digital' ? ` pt-now-font-${look.style}` : ''}`}
      style={{ '--pt-now': colour } as React.CSSProperties}
      aria-hidden="true"
    >
      {n.progress === 'sweep' && <div className="pt-now-sweep" style={{ height: pct }} />}
      {n.progress === 'bar' && <div className="pt-now-bar" style={{ width: pct }} />}
      {n.progress === 'line' && (
        <div className="pt-now-line" style={{ top: pct }}>
          <i />
          <span>{nowClock}</span>
        </div>
      )}
      {n.progress === 'ring' && <Ring progress={info.progress} text={String(info.leftMin)} />}
      {text && n.shape === 'chip' && <span className="pt-now-chip">{n.label === 'left' ? `NOW · ${text}` : text}</span>}
      {n.shape === 'ribbon' && (
        <>
          <span className="pt-now-ribbon">NOW</span>
          {text && <span className="pt-now-under">{text}</span>}
        </>
      )}
      {text && n.shape === 'digital' && <span className="pt-now-digital">{text}</span>}
      {text && n.shape === 'note' && <span className="pt-now-note">← now · {text}</span>}
    </div>
  );
};

/** "Next · in 35 min" on the next lesson. */
export const NextUpChip: React.FC<{ inMin: number; colour: string }> = ({ inMin, colour }) => (
  <span className="pt-next-chip" style={{ '--pt-now': colour } as React.CSSProperties} aria-hidden="true">
    Next · in {inMin} min
  </span>
);

/** Screen-only styles for the marker; the label and break styles come from PERIODS_CSS. */
export const NOW_CSS = `
.pt-now { position: absolute; inset: 0; pointer-events: none; z-index: 4; color: var(--pt-now); border-radius: inherit; overflow: hidden; }
.pt-now-o-solid { box-shadow: inset 0 0 0 2.5px var(--pt-now); }
.pt-now-o-dashed { outline: 2px dashed var(--pt-now); outline-offset: -4px; }
.pt-now-o-glow { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--pt-now) 70%, transparent), inset 0 0 16px color-mix(in srgb, var(--pt-now) 40%, transparent); }
.pt-now-o-pulse { animation: pt-pulse 2.4s ease-in-out infinite; }
@keyframes pt-pulse { 0%, 100% { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--pt-now) 45%, transparent); } 50% { box-shadow: inset 0 0 0 3px var(--pt-now), inset 0 0 18px color-mix(in srgb, var(--pt-now) 35%, transparent); } }
@media (prefers-reduced-motion: reduce) { .pt-now-o-pulse { animation: none; box-shadow: inset 0 0 0 2.5px var(--pt-now); } }
.pt-now-bar { position: absolute; left: 0; bottom: 0; height: 4px; background: var(--pt-now); }
.pt-now-sweep { position: absolute; left: 0; right: 0; top: 0; background: color-mix(in srgb, var(--pt-now) 14%, transparent); border-bottom: 2px dashed var(--pt-now); }
.pt-now-line { position: absolute; left: 0; right: 0; height: 2px; background: var(--pt-now); }
.pt-now-line i { position: absolute; left: -1px; top: -4px; width: 10px; height: 10px; border-radius: 10px; background: var(--pt-now); }
.pt-now-line span { position: absolute; right: 4px; top: 3px; font-size: 9.5px; font-weight: 800; }
.pt-now-ring { position: absolute; right: 5px; bottom: 5px; width: 38px; height: 38px; }
.pt-now-chip, .pt-next-chip { position: absolute; right: 4px; top: 3px; font-size: 9px; font-weight: 800; color: #fff; background: var(--pt-now); border-radius: 999px; padding: 1px 7px; white-space: nowrap; letter-spacing: 0.01em; max-width: calc(100% - 8px); overflow: hidden; text-overflow: ellipsis; }
.pt-next-chip { background: color-mix(in srgb, var(--pt-now) 80%, #1e293b); opacity: 0.85; z-index: 3; pointer-events: none; }
.pt-now-ribbon { position: absolute; right: -26px; top: 10px; transform: rotate(45deg); background: var(--pt-now); color: #fff; font-weight: 800; font-size: 9px; padding: 1px 28px; }
.pt-now-under { position: absolute; right: 6px; bottom: 5px; font-size: 9.5px; font-weight: 800; }
.pt-now-digital { position: absolute; right: 6px; bottom: 6px; font-family: "MVP Orbitron", ui-monospace, monospace; font-weight: 800; font-size: 17px; letter-spacing: 0.05em; padding: 1px 8px; border-radius: 6px; background: color-mix(in srgb, var(--th-paper, #fff) 92%, transparent); border: 2px solid var(--pt-now); font-variant-numeric: tabular-nums; }
.pt-now-font-board .pt-now-digital { font-family: "MVP Share Tech Mono", ui-monospace, monospace; font-size: 12px; letter-spacing: 0.1em; background: #fef9c3; border-width: 1px; border-radius: 4px; }
.pt-now-note { position: absolute; right: 8px; bottom: 6px; font-family: "MVP Caveat", cursive; font-size: 17px; transform: rotate(-3deg); }
.pt-cell.pt-now-hl { box-shadow: inset 0 0 0 2.5px var(--pt-now) !important; }
.pt-cell.pt-ink.pt-now-hl { box-shadow: none !important; background-image: linear-gradient(100deg, transparent 4%, rgba(253, 224, 71, 0.65) 6%, rgba(253, 224, 71, 0.8) 90%, transparent 94%) !important; }
.pt-label-now { display: inline-block; margin-top: 3px; font-size: 8.5px; font-weight: 800; color: #fff; background: var(--pt-now); border-radius: 999px; padding: 0 6px; font-family: inherit; letter-spacing: 0; }
@media print { .pt-now, .pt-now-line, .pt-now-ring, .pt-now-chip, .pt-next-chip, .pt-now-ribbon, .pt-now-under, .pt-now-digital, .pt-now-note, .pt-label-now, .pt-break-chip { display: none !important; } .pt-cell.pt-now-hl, .pt-cell.pt-ink.pt-now-hl { box-shadow: none !important; background-image: none !important; } }
.pt-break-chip { display: inline-block; margin-left: 4px; font-size: 8.5px; font-weight: 800; color: #fff; background: var(--pt-now); border-radius: 999px; padding: 0 6px; vertical-align: 1px; }
`;

let cssAdded = false;
/** Adds the period and Now marker styles to the page (once). */
export function installPeriodCss(): void {
  if (cssAdded || typeof document === 'undefined') return;
  cssAdded = true;
  const style = document.createElement('style');
  style.id = 'mvp-period-styles';
  style.textContent = PERIODS_CSS + NOW_CSS;
  document.head.appendChild(style);
}
