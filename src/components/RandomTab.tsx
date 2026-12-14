// Tools → Random: Names (the name picker: Quick, Wheel or Board), Dice, Range (a number from a
// to b, with or without repeats) and Coin. Settings, drawn numbers and the last rolls stay on
// this device. Sounds are made by the app and can be switched off.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  BOARD_MAX,
  clampSides,
  d6Pips,
  describeRoll,
  DICE_SIDES,
  drawNumbers,
  flipCoin,
  MAX_DICE,
  numbersLeft,
  PICK_COUNTS,
  RANGE_LIMIT,
  randInt,
  rangeBounds,
  rangeKey,
  rangeSize,
  rollDice,
  tumbleDelays,
  type CoinSide,
  type RangeBounds,
} from '../engine/randomNumbers';
import { playTada, playTick, unlockAudio } from '../services/sounds';
import { usePlannerStore } from '../store/usePlannerStore';

export type RandomMode = 'names' | 'dice' | 'range' | 'coin';

export interface RandomSettings {
  diceCount: number;
  diceSides: number;
  rangeFrom: number;
  rangeTo: number;
  rangeInclude: boolean;
  rangeRemove: boolean;
  rangeCount: number;
}

export const DEFAULT_RANDOM: RandomSettings = {
  diceCount: 1,
  diceSides: 6,
  rangeFrom: 1,
  rangeTo: 30,
  rangeInclude: true,
  rangeRemove: true,
  rangeCount: 1,
};

const DRAWN_KEY = 'mvplanner.random.drawn';
const ROLLS_KEY = 'mvplanner.random.rolls';
const COIN_KEY = 'mvplanner.random.coin';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private window */
  }
}

const seg = (on: boolean) =>
  `px-3 py-1.5 font-semibold cursor-pointer disabled:cursor-default ${on ? 'bg-blue-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`;
const segWrap = 'inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px] divide-x divide-slate-200';
const btn = 'flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-40';
const goBtn = 'px-8 py-2 rounded-lg bg-blue-900 text-white text-[15px] font-bold hover:bg-blue-800 disabled:opacity-40 cursor-pointer';
const lbl = 'text-[12.5px] font-semibold text-slate-600';

/** Space starts a roll / pick / flip, unless you're typing or on a button (Space clicks it anyway). */
function useSpaceKey(action: () => void) {
  const ref = useRef(action);
  ref.current = action;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, button, [contenteditable="true"]') || t.isContentEditable)) return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Runs `onFace` on each step of a short tumble, then `onDone`. Returns a cancel function. */
function tumble(ms: number, onFace: () => void, onDone: () => void): () => void {
  const delays = tumbleDelays(ms);
  let i = 0;
  let t: number | undefined;
  const step = () => {
    if (i >= delays.length) {
      onDone();
      return;
    }
    onFace();
    t = window.setTimeout(step, delays[i++]);
  };
  step();
  return () => window.clearTimeout(t);
}

/** A number box that lets you type freely and only passes on whole numbers. */
const NumberBox: React.FC<{ value: number; onChange: (n: number) => void; label: string; disabled?: boolean; width?: string }> = ({
  value,
  onChange,
  label,
  disabled,
  width = 'w-20',
}) => {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (Number(text) !== value) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="text"
      inputMode="numeric"
      value={text}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d-]/g, '');
        setText(t);
        if (/^-?\d+$/.test(t)) onChange(Number(t));
      }}
      onBlur={() => setText(String(value))}
      className={`${width} rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-[14px] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-300`}
    />
  );
};

// ---------------------------------------------------------------- Dice

const DIE_SHAPES: Record<number, string> = {
  4: '50,6 95,90 5,90',
  8: '50,3 95,50 50,97 5,50',
  10: '50,3 95,42 50,97 5,42',
  12: '50,3 96,36 79,92 21,92 4,36',
  20: '50,3 93,27 93,73 50,97 7,73 7,27',
};

const Die: React.FC<{ value: number; sides: number; size: number; rolling: boolean }> = ({ value, sides, size, rolling }) => {
  const wobble = rolling ? 'random-die-wobble' : '';
  if (sides === 6) {
    const pips = d6Pips(value);
    return (
      <div
        className={`grid grid-cols-3 grid-rows-3 rounded-[20%] bg-white border-2 border-slate-300 shadow-[0_6px_14px_rgba(15,23,42,.15)] ${wobble}`}
        style={{ width: size, height: size, padding: size * 0.13 }}
        role="img"
        aria-label={String(value)}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="place-self-center rounded-full" style={{ width: size * 0.17, height: size * 0.17, background: pips.includes(i + 1) ? '#1e3a8a' : 'transparent' }} />
        ))}
      </div>
    );
  }
  const shape = DIE_SHAPES[sides];
  const digits = String(value).length;
  const font = size * (digits >= 4 ? 0.22 : digits === 3 ? 0.27 : 0.34);
  return (
    <div className={`relative flex items-center justify-center ${wobble}`} style={{ width: size, height: size }} role="img" aria-label={String(value)}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full drop-shadow-[0_5px_8px_rgba(15,23,42,.18)]" aria-hidden="true">
        {shape ? (
          <polygon points={shape} fill="#fff" stroke="#94a3b8" strokeWidth={2.5} strokeLinejoin="round" />
        ) : (
          <rect x={5} y={5} width={90} height={90} rx={18} fill="#fff" stroke="#94a3b8" strokeWidth={2.5} />
        )}
      </svg>
      <b className="relative text-blue-900 tabular-nums" style={{ fontSize: font, marginTop: sides === 4 ? size * 0.16 : 0 }}>
        {value}
      </b>
    </div>
  );
};

const DiceMode: React.FC<{
  s: RandomSettings;
  onSettings: (patch: Partial<RandomSettings>) => void;
  sound: boolean;
  full: boolean;
  busy: boolean;
  setBusy: (b: boolean) => void;
  footer: (extra: React.ReactNode) => React.ReactNode;
}> = ({ s, onSettings, sound, full, busy, setBusy, footer }) => {
  const sides = clampSides(s.diceSides);
  const count = Math.min(MAX_DICE, Math.max(1, s.diceCount));
  const [faces, setFaces] = useState<number[] | null>(null);
  const [rolls, setRolls] = useState<{ values: number[]; sides: number }[]>(() => readJson(ROLLS_KEY, []));
  const [custom, setCustom] = useState(!(DICE_SIDES as readonly number[]).includes(sides));
  const cancel = useRef<() => void>(() => {});
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => () => cancel.current(), []);

  const roll = useCallback(() => {
    if (busy) return;
    if (sound) unlockAudio();
    const final = rollDice(count, sides);
    setBusy(true);
    cancel.current = tumble(
      700,
      () => {
        setFaces(rollDice(count, sides));
        if (soundRef.current) playTick();
      },
      () => {
        setFaces(final);
        setBusy(false);
        if (soundRef.current) playTada();
        setRolls((prev) => {
          const next = [{ values: final, sides }, ...prev].slice(0, 10);
          writeJson(ROLLS_KEY, next);
          return next;
        });
      },
    );
  }, [busy, count, sides, sound, setBusy]);
  useSpaceKey(roll);

  const shown = faces && faces.length === count ? faces : null;
  const size = full ? (count > 3 ? 150 : 200) : count > 4 ? 76 : count > 2 ? 90 : 104;
  return (
    <div className="space-y-3">
      {!full && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={lbl}>How many dice</span>
          <div className={segWrap} role="radiogroup" aria-label="How many dice">
            {Array.from({ length: MAX_DICE }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" role="radio" aria-checked={count === n} disabled={busy} onClick={() => { setFaces(null); onSettings({ diceCount: n }); }} className={seg(count === n)}>
                {n}
              </button>
            ))}
          </div>
          <span className={lbl}>Sides</span>
          <div className={segWrap} role="radiogroup" aria-label="Sides">
            {DICE_SIDES.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={!custom && sides === n}
                disabled={busy}
                onClick={() => {
                  setCustom(false);
                  setFaces(null);
                  onSettings({ diceSides: n });
                }}
                className={seg(!custom && sides === n)}
              >
                {n}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={custom} disabled={busy} onClick={() => setCustom(true)} className={seg(custom)} title="Any number of sides, 2 to 1000">
              x
            </button>
          </div>
          {custom && (
            <label className="flex items-center gap-1.5">
              <NumberBox value={sides} label="Number of sides" width="w-20" disabled={busy} onChange={(n) => { setFaces(null); onSettings({ diceSides: clampSides(n) }); }} />
              <span className="text-[11.5px] text-slate-500">sides (2–1000)</span>
            </label>
          )}
        </div>
      )}
      <div className="flex flex-col items-center gap-3 py-2">
        <button type="button" onClick={roll} disabled={busy} className="flex flex-wrap justify-center gap-5 cursor-pointer disabled:cursor-default" aria-label="Roll">
          {Array.from({ length: count }, (_, i) => (
            <Die key={i} value={shown?.[i] ?? (sides === 6 ? 6 : sides)} sides={sides} size={size} rolling={busy} />
          ))}
        </button>
        <div className={`font-extrabold text-blue-900 tabular-nums min-h-[40px] ${full ? 'text-6xl' : 'text-[30px]'}`} aria-live="polite">
          {shown && !busy ? describeRoll(shown) : busy ? '' : <span className="text-[15px] font-semibold text-slate-500">Press Roll</span>}
        </div>
        <button type="button" onClick={roll} disabled={busy} className={`${goBtn} ${full ? 'text-2xl px-12 py-3' : ''}`}>
          {busy ? 'Rolling…' : 'Roll'}
        </button>
      </div>
      {footer(
        <>
          {rolls.length > 0 && (
            <button type="button" className={btn} disabled={busy} onClick={() => { setRolls([]); writeJson(ROLLS_KEY, []); }}>
              <RotateCcw className="w-3.5 h-3.5" /> Clear history
            </button>
          )}
        </>,
      )}
      {!full && rolls.length > 0 && (
        <div className="text-center">
          <div className="text-[11.5px] font-semibold text-slate-500 mb-1">Last rolls</div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {rolls.map((r, i) => {
              const total = r.values.reduce((a, b) => a + b, 0);
              return (
                <span key={i} className={`px-2 py-0.5 rounded-full text-[12px] ${i === 0 ? 'bg-indigo-50 text-indigo-900 font-semibold' : 'bg-slate-100 text-slate-500'}`} title={`d${r.sides}`}>
                  {r.values.length > 1 ? `${total} (${r.values.join('+')})` : total}
                </span>
              );
            })}
          </div>
        </div>
      )}
      <div className="hidden sm:block text-center text-[11px] text-slate-500">Space bar rolls too</div>
    </div>
  );
};

// ---------------------------------------------------------------- Range

interface Drawn {
  key: string;
  numbers: number[];
}

const RangeMode: React.FC<{
  s: RandomSettings;
  onSettings: (patch: Partial<RandomSettings>) => void;
  classSize: number;
  sound: boolean;
  full: boolean;
  busy: boolean;
  setBusy: (b: boolean) => void;
  footer: (extra: React.ReactNode) => React.ReactNode;
}> = ({ s, onSettings, classSize, sound, full, busy, setBusy, footer }) => {
  const showToast = usePlannerStore((st) => st.showToast);
  const bounds = rangeBounds(s.rangeFrom, s.rangeTo, s.rangeInclude);
  const key = bounds ? rangeKey(bounds) : '';
  const [drawn, setDrawn] = useState<Drawn>(() => readJson<Drawn>(DRAWN_KEY, { key: '', numbers: [] }));
  // A different range starts a fresh draw.
  const numbers = drawn.key === key ? drawn.numbers : [];
  const [latest, setLatest] = useState<number[]>([]);
  const [flicker, setFlicker] = useState<number[] | null>(null);
  const cancel = useRef<() => void>(() => {});
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => () => cancel.current(), []);
  useEffect(() => setLatest([]), [key]);

  const save = (next: number[]) => {
    const d = { key, numbers: next };
    setDrawn(d);
    writeJson(DRAWN_KEY, d);
  };
  const left = bounds ? numbersLeft(bounds, numbers, s.rangeRemove) : 0;
  const clampLimit = (n: number) => Math.min(RANGE_LIMIT, Math.max(-RANGE_LIMIT, n));
  const lo = clampLimit(Math.min(s.rangeFrom, s.rangeTo));
  const hi = clampLimit(Math.max(s.rangeFrom, s.rangeTo));
  const tooWide = Math.abs(s.rangeFrom) > RANGE_LIMIT || Math.abs(s.rangeTo) > RANGE_LIMIT;
  // Keep and Remove use the draw differently, so switching starts a fresh one.
  const setRemove = (remove: boolean) => {
    if (remove === s.rangeRemove) return;
    setLatest([]);
    save([]);
    onSettings({ rangeRemove: remove });
  };

  const pick = useCallback(() => {
    if (busy || !bounds || left === 0) return;
    if (sound) unlockAudio();
    const result = drawNumbers(bounds, numbers, s.rangeCount, s.rangeRemove);
    if (result.length === 0) return;
    setBusy(true);
    setLatest([]);
    cancel.current = tumble(
      650,
      () => {
        setFlicker(result.map(() => randInt((bounds as RangeBounds).lo, (bounds as RangeBounds).hi)));
        if (soundRef.current) playTick();
      },
      () => {
        setFlicker(null);
        setLatest(result);
        setBusy(false);
        if (soundRef.current) playTada();
        save(s.rangeRemove ? [...numbers, ...result] : [...numbers, ...result].slice(-200));
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, bounds?.lo, bounds?.hi, left, numbers, s.rangeCount, s.rangeRemove, sound, setBusy]);
  useSpaceKey(pick);

  const reset = () => {
    setLatest([]);
    save([]);
  };
  const copyOrder = async () => {
    try {
      await navigator.clipboard.writeText(numbers.join(', '));
      showToast('Order copied');
    } catch {
      showToast("Couldn't copy here. Select the numbers and copy them instead.");
    }
  };

  const shown = flicker ?? latest;
  const board = bounds && rangeSize(bounds) <= BOARD_MAX;
  const drawnSet = new Set(numbers);
  const bigFont = full ? (shown.length > 2 ? 'text-[16vh]' : 'text-[24vh]') : shown.length > 2 ? 'text-[56px]' : 'text-[88px]';
  const order = numbers.length > 40 ? `…, ${numbers.slice(-40).join(', ')}` : numbers.join(', ');

  return (
    <div className="space-y-3">
      {!full && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="flex items-center gap-2">
              <span className={lbl}>From</span>
              <NumberBox value={s.rangeFrom} label="From" disabled={busy} onChange={(n) => onSettings({ rangeFrom: n })} />
            </label>
            <label className="flex items-center gap-2">
              <span className={lbl}>to</span>
              <NumberBox value={s.rangeTo} label="To" disabled={busy} onChange={(n) => onSettings({ rangeTo: n })} />
            </label>
            <div className={segWrap} role="radiogroup" aria-label="Ends">
              <button type="button" role="radio" aria-checked={s.rangeInclude} disabled={busy} onClick={() => onSettings({ rangeInclude: true })} className={seg(s.rangeInclude)} title={`${lo} and ${hi} can come up`}>
                Include {lo.toLocaleString()} and {hi.toLocaleString()}
              </button>
              <button type="button" role="radio" aria-checked={!s.rangeInclude} disabled={busy} onClick={() => onSettings({ rangeInclude: false })} className={seg(!s.rangeInclude)} title={`Only the numbers between ${lo} and ${hi}`}>
                Leave {lo.toLocaleString()} and {hi.toLocaleString()} out
              </button>
            </div>
            {classSize > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSettings({ rangeFrom: 1, rangeTo: classSize, rangeInclude: true })}
                className="px-2.5 py-1 rounded-full border border-slate-300 text-[12px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                1 to class size ({classSize})
              </button>
            )}
          </div>
          {tooWide && (
            <p className="text-[12px] text-amber-700">The largest range is {(-RANGE_LIMIT).toLocaleString()} to {RANGE_LIMIT.toLocaleString()}, so bigger numbers are cut to that.</p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className={segWrap} role="radiogroup" aria-label="After a pick">
              <button type="button" role="radio" aria-checked={!s.rangeRemove} disabled={busy} onClick={() => setRemove(false)} className={seg(!s.rangeRemove)} title="A number can come up again">
                Keep numbers
              </button>
              <button type="button" role="radio" aria-checked={s.rangeRemove} disabled={busy} onClick={() => setRemove(true)} className={seg(s.rangeRemove)} title="No repeats until you press Reset">
                Remove numbers
              </button>
            </div>
            <span className={lbl}>Pick</span>
            <div className={segWrap} role="radiogroup" aria-label="How many at a time">
              {PICK_COUNTS.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={s.rangeCount === n} disabled={busy} onClick={() => onSettings({ rangeCount: n })} className={seg(s.rangeCount === n)}>
                  {n}
                </button>
              ))}
            </div>
            <span className={lbl}>at a time</span>
          </div>
        </>
      )}
      {!bounds ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
          There are no whole numbers between {lo} and {hi}. Include the ends or widen the range.
        </div>
      ) : (
        <>
          <div className="flex flex-col items-center gap-3 py-1">
            <div className={`leading-none font-extrabold text-blue-900 tabular-nums text-center break-all min-h-[96px] flex items-center ${bigFont}`} aria-live="polite">
              {shown.length ? shown.join(' · ') : <span className="text-[15px] font-semibold text-slate-500">Press Pick</span>}
            </div>
            <button type="button" onClick={pick} disabled={busy || left === 0} className={`${goBtn} ${full ? 'text-2xl px-12 py-3' : ''}`}>
              {busy ? '…' : 'Pick'}
            </button>
            <div className="text-[12px] text-slate-500 text-center">
              {s.rangeRemove
                ? `${numbers.length} picked · ${left.toLocaleString()} left${numbers.length && !full ? ` · order: ${order}` : ''}`
                : `${rangeSize(bounds).toLocaleString()} numbers in the draw (${bounds.lo.toLocaleString()} to ${bounds.hi.toLocaleString()})`}
            </div>
            {s.rangeRemove && left === 0 && <div className="text-[12px] text-slate-500">Every number has been picked. Press Reset to start again.</div>}
          </div>
          {footer(
            <>
              {s.rangeRemove && (
                <button type="button" className={btn} disabled={busy} onClick={reset}>
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              )}
              {s.rangeRemove && numbers.length > 0 && !full && (
                <button type="button" className={btn} disabled={busy} onClick={copyOrder}>
                  <Copy className="w-3.5 h-3.5" /> Copy order
                </button>
              )}
            </>,
          )}
          {board && (
            <div className={`grid gap-1.5 mx-auto w-full ${full ? 'max-w-[900px] grid-cols-[repeat(auto-fill,minmax(64px,1fr))]' : 'max-w-[520px] grid-cols-[repeat(auto-fill,minmax(40px,1fr))]'}`}>
              {Array.from({ length: rangeSize(bounds) }, (_, i) => bounds.lo + i).map((n) => {
                const now = !busy && latest.includes(n);
                const used = s.rangeRemove && drawnSet.has(n) && !now;
                return (
                  <span
                    key={n}
                    className={`text-center rounded-md font-bold tabular-nums ${full ? 'py-2 text-2xl' : 'py-1.5 text-[13px]'} ${
                      now
                        ? 'bg-amber-200 text-amber-950 ring-2 ring-amber-500'
                        : used
                          ? 'bg-white text-slate-300 line-through border border-dashed border-slate-200'
                          : 'bg-slate-100 text-slate-900'
                    }`}
                  >
                    {n}
                  </span>
                );
              })}
            </div>
          )}
          {!full && <div className="hidden sm:block text-center text-[11px] text-slate-500">Space bar picks too</div>}
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- Coin

const CoinMode: React.FC<{
  sound: boolean;
  full: boolean;
  busy: boolean;
  setBusy: (b: boolean) => void;
  footer: (extra: React.ReactNode) => React.ReactNode;
}> = ({ sound, full, busy, setBusy, footer }) => {
  const [side, setSide] = useState<CoinSide | null>(null);
  const [tally, setTally] = useState<{ heads: number; tails: number }>(() => readJson(COIN_KEY, { heads: 0, tails: 0 }));
  const [spin, setSpin] = useState(0);
  const t = useRef<number | undefined>(undefined);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => () => window.clearTimeout(t.current), []);

  const flip = useCallback(() => {
    if (busy) return;
    if (sound) unlockAudio();
    const result = flipCoin();
    setBusy(true);
    setSide(null);
    setSpin((n) => n + 1);
    if (sound) playTick();
    t.current = window.setTimeout(() => {
      setSide(result);
      setBusy(false);
      if (soundRef.current) playTada();
      setTally((prev) => {
        const next = { ...prev, [result]: prev[result] + 1 };
        writeJson(COIN_KEY, next);
        return next;
      });
    }, 900);
  }, [busy, sound, setBusy]);
  useSpaceKey(flip);

  const size = full ? 'min(46vh, 70vw)' : '170px';
  return (
    <div className="space-y-3">
      <div className="flex flex-col items-center gap-3 py-2" style={{ perspective: 800 }}>
        <button
          key={spin}
          type="button"
          onClick={flip}
          disabled={busy}
          aria-label="Flip the coin"
          className={`rounded-full flex items-center justify-center font-extrabold cursor-pointer disabled:cursor-default border-[6px] border-amber-500 bg-gradient-to-b from-amber-200 to-amber-400 text-amber-900 shadow-[0_8px_18px_rgba(120,53,15,.25),inset_0_-6px_0_rgba(120,53,15,.18)] ${spin ? 'random-coin-flip' : ''}`}
          style={{ width: size, height: size, fontSize: full ? '9vh' : 34 }}
        >
          {side === 'heads' ? 'H' : side === 'tails' ? 'T' : busy ? '' : '?'}
        </button>
        <div className={`font-extrabold text-blue-900 min-h-[40px] ${full ? 'text-6xl' : 'text-[30px]'}`} aria-live="polite">
          {side ? (side === 'heads' ? 'Heads' : 'Tails') : busy ? '' : <span className="text-[15px] font-semibold text-slate-500">Press Flip</span>}
        </div>
        <button type="button" onClick={flip} disabled={busy} className={`${goBtn} ${full ? 'text-2xl px-12 py-3' : ''}`}>
          {busy ? '…' : 'Flip'}
        </button>
        <div className="text-[12px] text-slate-500">
          Heads {tally.heads} · Tails {tally.tails}
        </div>
      </div>
      {footer(
        tally.heads + tally.tails > 0 ? (
          <button type="button" className={btn} disabled={busy} onClick={() => { setTally({ heads: 0, tails: 0 }); writeJson(COIN_KEY, { heads: 0, tails: 0 }); setSide(null); }}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset count
          </button>
        ) : null,
      )}
      {!full && <div className="hidden sm:block text-center text-[11px] text-slate-500">Space bar flips too</div>}
    </div>
  );
};

// ---------------------------------------------------------------- Tab

const MODES: [RandomMode, string][] = [
  ['names', '👤 Names'],
  ['dice', '🎲 Dice'],
  ['range', '🔢 Range'],
  ['coin', '🪙 Coin'],
];

export const RandomTab: React.FC<{
  mode: RandomMode;
  onMode: (m: RandomMode) => void;
  sound: boolean;
  onSound: (v: boolean) => void;
  full: boolean;
  onFull: (v: boolean) => void;
  settings: RandomSettings;
  onSettings: (patch: Partial<RandomSettings>) => void;
  /** The name picker (Quick / Wheel / Board) with its class list. */
  names: React.ReactNode;
  classSize: number;
}> = (p) => {
  const [busy, setBusy] = useState(false);
  useEffect(() => setBusy(false), [p.mode]);
  const title = p.mode === 'dice' ? 'Dice' : p.mode === 'range' ? 'Random number' : 'Coin';

  const footer = (extra: React.ReactNode) => (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {extra}
      <button type="button" onClick={() => p.onFull(!p.full)} disabled={busy} className={btn}>
        {p.full ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />} {p.full ? 'Close full screen' : 'Full screen'}
      </button>
    </div>
  );
  const common = { sound: p.sound, full: p.full, busy, setBusy, footer };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className={segWrap} role="radiogroup" aria-label="What to pick">
          {MODES.map(([m, label]) => (
            <button key={m} type="button" role="radio" aria-checked={p.mode === m} disabled={busy} onClick={() => { p.onFull(false); p.onMode(m); }} className={`${seg(p.mode === m)} text-[13px]`}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => p.onSound(!p.sound)}
          aria-pressed={p.sound}
          title="Sound for Random (this device)"
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-[12.5px] font-semibold hover:bg-slate-50 cursor-pointer"
        >
          {p.sound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-red-600" />} Sound {p.sound ? 'on' : 'off'}
        </button>
      </div>
      {p.mode === 'names' ? (
        p.names
      ) : (
        // Same elements in or out of full screen, so a roll in progress isn't lost when switching.
        <div className={p.full ? 'fixed inset-0 z-[60] bg-white flex flex-col p-8 overflow-auto' : ''} role={p.full ? 'dialog' : undefined} aria-label={p.full ? title : undefined}>
          {p.full && (
            <div className="flex items-center justify-between mb-4">
              <div className="text-3xl font-extrabold text-blue-900">{title}</div>
              <div className="text-sm text-slate-500">Esc to close</div>
            </div>
          )}
          <div className={p.full ? 'flex-1 flex flex-col justify-center' : ''}>
            {p.mode === 'dice' ? (
              <DiceMode s={p.settings} onSettings={p.onSettings} {...common} />
            ) : p.mode === 'range' ? (
              <RangeMode s={p.settings} onSettings={p.onSettings} classSize={p.classSize} {...common} />
            ) : (
              <CoinMode {...common} />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
