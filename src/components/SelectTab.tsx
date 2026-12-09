// Tools → Random → Names (was Tools → Select): pick a student at random. Quick (a big name), Wheel (a spinning wheel that slows
// under a pointer) or Board (a light hops across numbered tiles, settles on one and it flips to
// show the name). Sounds are made by the app and can be switched off.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, Timer, Volume2, VolumeX } from 'lucide-react';
import {
  boardHops,
  easeOutCubic,
  pickName,
  scaleDelays,
  SELECT_SPEEDS,
  shuffle,
  sliceAtPointer,
  spinStop,
  wheelLabels,
  type SelectSpeed,
} from '../engine/classroomTools';
import { playTada, playTick, unlockAudio } from '../services/sounds';

export type SelectMode = 'quick' | 'wheel' | 'board';

const COLORS = ['#a7c3f2', '#f6c58f', '#b9e3c6', '#f4a9b8', '#d3c1f0', '#f9e08b', '#9fd8e0', '#f7b7a3'];

const seg = (on: boolean) =>
  `px-3 py-1.5 font-semibold cursor-pointer ${on ? 'bg-blue-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`;
const btn = 'flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-40';
/** With "reduce motion" on, the wheel turns quickly and the board lights only the picked tile. */
const reducedMotion = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const goBtn = 'px-7 py-2 rounded-lg bg-blue-900 text-white text-[15px] font-bold hover:bg-blue-800 disabled:opacity-40 cursor-pointer';

// ---------------------------------------------------------------- Wheel

const Wheel: React.FC<{
  pool: string[];
  sound: boolean;
  speed: SelectSpeed;
  big: boolean;
  /** Goes up when Reset is pressed: clears the last winner. */
  resetTick: number;
  onPicked: (name: string) => void;
  onSpinning: (on: boolean) => void;
}> = ({ pool, sound, speed, big, resetTick, onPicked, onSpinning }) => {
  const gRef = useRef<SVGGElement>(null);
  const rot = useRef(0);
  const raf = useRef(0);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const [spinning, setSpinning] = useState(false);
  const [frozen, setFrozen] = useState<string[] | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  // While spinning (and while a winner is shown) the slices stay as they were.
  const slices = frozen ?? pool;
  const labels = useMemo(() => wheelLabels(slices), [slices]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Keep showing the winner's wheel after a pick; anything else (absent ticks, Reset) redraws it.
  useEffect(() => {
    if (spinning || !frozen) return;
    const afterPick = winner !== null && frozen.filter((x) => x !== winner).join('|') === pool.join('|');
    if (!afterPick && frozen.join('|') !== pool.join('|')) {
      setFrozen(null);
      setWinner(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool.join('|')]);
  useEffect(() => {
    if (resetTick === 0 || spinning) return;
    setFrozen(null);
    setWinner(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTick]);

  const spin = () => {
    if (spinning || pool.length === 0) return;
    if (sound) unlockAudio();
    const names = [...pool];
    const n = names.length;
    const w = Math.floor(Math.random() * n);
    const from = rot.current % 360;
    const pace = SELECT_SPEEDS[speed];
    const calm = reducedMotion();
    const to = spinStop(from, n, w, calm ? 1 : pace.turns + Math.floor(Math.random() * 2), Math.random() * 0.8 - 0.4);
    const ms = calm ? 600 : pace.ms * (0.95 + Math.random() * 0.1);
    const t0 = performance.now();
    let last = sliceAtPointer(from, n);
    setFrozen(names);
    setWinner(null);
    setSpinning(true);
    onSpinning(true);
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const r = from + (to - from) * easeOutCubic(p);
      rot.current = r;
      gRef.current?.setAttribute('transform', `rotate(${r} 200 200)`);
      const s = sliceAtPointer(r, n);
      if (s !== last) {
        last = s;
        if (soundRef.current) playTick();
      }
      if (p < 1) {
        raf.current = requestAnimationFrame(frame);
        return;
      }
      setSpinning(false);
      onSpinning(false);
      setWinner(names[w]);
      if (soundRef.current) playTada();
      onPicked(names[w]);
    };
    raf.current = requestAnimationFrame(frame);
  };

  const n = slices.length;
  const font = n > 30 ? 9 : n > 22 ? 11 : n > 14 ? 13 : 15;
  const size = big ? 'min(68vh, 80vw)' : 'min(340px, 78vw)';
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <div
          className="absolute left-1/2 -translate-x-1/2 -top-1.5 z-10 w-0 h-0 border-x-[15px] border-x-transparent border-t-[28px] border-t-red-600 drop-shadow"
          aria-hidden="true"
        />
        <svg viewBox="0 0 400 400" className="w-full h-full" role="img" aria-label={`Wheel with ${n} names`}>
          <g ref={gRef} transform={`rotate(${rot.current} 200 200)`}>
            {n === 1 && <circle cx={200} cy={200} r={192} fill={COLORS[0]} stroke="#fff" strokeWidth={2} />}
            {n > 1 &&
              slices.map((name, i) => {
                const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
                const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
                const large = 360 / n > 180 ? 1 : 0;
                const d = `M200,200 L${200 + 192 * Math.cos(a0)},${200 + 192 * Math.sin(a0)} A192,192 0 ${large} 1 ${200 + 192 * Math.cos(a1)},${200 + 192 * Math.sin(a1)} Z`;
                // Keep neighbours different when the count wraps onto the first colour.
                const color = COLORS[(i === n - 1 && n % COLORS.length === 1 ? i + 1 : i) % COLORS.length];
                return <path key={name} d={d} fill={color} stroke="#fff" strokeWidth={2} />;
              })}
            {n > 0 &&
              slices.map((name, i) => {
                const mid = ((i + 0.5) * 360) / n;
                return (
                  <text
                    key={name}
                    // One name: across the top, upright. More: along each slice, from the rim in.
                    transform={n === 1 ? 'translate(200 110)' : `rotate(${mid - 90} 200 200) translate(380 200)`}
                    textAnchor={n === 1 ? 'middle' : 'end'}
                    dominantBaseline="middle"
                    fontSize={font}
                    fontWeight={700}
                    fill="#0f172a"
                  >
                    {labels[i].length > 13 ? `${labels[i].slice(0, 12)}…` : labels[i]}
                  </text>
                );
              })}
          </g>
          <circle cx={200} cy={200} r={28} fill="#1e3a8a" stroke="#fff" strokeWidth={4} />
        </svg>
      </div>
      <div className={`min-h-[56px] flex items-center justify-center font-extrabold text-blue-900 ${big ? 'text-6xl mt-4 mb-4' : 'text-[30px] mt-2 mb-1'}`} aria-live="polite">
        {winner ? `🎉 ${winner}` : spinning ? '' : <span className="text-[15px] font-semibold text-slate-500">Press Spin</span>}
      </div>
      <button type="button" onClick={spin} disabled={spinning || pool.length === 0} className={`${goBtn} ${big ? 'text-2xl px-12 py-3' : ''}`}>
        {spinning ? 'Spinning…' : 'Spin'}
      </button>
    </div>
  );
};

// ---------------------------------------------------------------- Board

const Board: React.FC<{
  present: string[];
  picked: string[];
  removePicked: boolean;
  sound: boolean;
  speed: SelectSpeed;
  big: boolean;
  resetTick: number;
  onPicked: (name: string) => void;
  onSpinning: (on: boolean) => void;
}> = ({ present, picked, removePicked, sound, speed, big, resetTick, onPicked, onSpinning }) => {
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const presentKey = present.join('|');
  const [order, setOrder] = useState<string[]>(() => shuffle(present));
  const [lit, setLit] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A new board when who is here changes.
  const lastKey = useRef(presentKey);
  useEffect(() => {
    if (lastKey.current === presentKey) return;
    lastKey.current = presentKey;
    window.clearTimeout(timer.current);
    setOrder(shuffle(present));
    setLit(null);
    setRevealed(null);
    setRunning(false);
    onSpinning(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presentKey]);

  // Reset turns the last picked tile back over
  useEffect(() => {
    if (resetTick === 0 || running) return;
    setLit(null);
    setRevealed(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTick]);

  const used = (name: string) => removePicked && picked.includes(name);
  const open = order.map((name, i) => (used(name) ? -1 : i)).filter((i) => i >= 0);
  const newBoard = () => {
    window.clearTimeout(timer.current);
    setOrder(shuffle(present));
    setLit(null);
    setRevealed(null);
    setRunning(false);
    onSpinning(false);
  };
  const go = () => {
    if (running || open.length === 0) return;
    if (sound) unlockAudio();
    const target = open[Math.floor(Math.random() * open.length)];
    // The hops plus a short pause before the flip take about the chosen time.
    const pace = SELECT_SPEEDS[speed];
    const pause = Math.round(pace.ms * 0.15);
    const calm = reducedMotion();
    const hops = boardHops(open, target, pace.hops + Math.floor(Math.random() * 3));
    const tiles = calm ? [target] : hops.tiles;
    const delays = calm ? [] : scaleDelays(hops.delays.slice(1), pace.ms - pause);
    delays.unshift(0);
    setRevealed(null);
    setRunning(true);
    onSpinning(true);
    let i = 0;
    const step = () => {
      setLit(tiles[i]);
      if (soundRef.current) playTick();
      if (i === tiles.length - 1) {
        timer.current = window.setTimeout(() => {
          setLit(null);
          setRevealed(target);
          setRunning(false);
          onSpinning(false);
          if (soundRef.current) playTada();
          onPicked(order[target]);
        }, pause);
        return;
      }
      i++;
      timer.current = window.setTimeout(step, delays[i]);
    };
    step();
  };

  const cols = order.length > 30 ? 7 : order.length > 20 ? 6 : order.length > 12 ? 5 : 4;
  // Full screen: the tiles share about 60% of the screen height, so Go stays in view with 40 names
  const rows = Math.max(1, Math.ceil(order.length / cols));
  const tileH = big ? { height: `min(12vh, ${(60 / rows).toFixed(1)}vh)` } : undefined;
  const short = (name: string) => {
    const p = name.split(' ');
    return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : name;
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {order.map((name, i) => {
          const isRevealed = revealed === i;
          const isUsed = used(name) && !isRevealed;
          const isLit = lit === i;
          const base = `rounded-xl flex flex-col items-center justify-center text-center px-1 overflow-hidden transition-transform duration-100 ${big ? '' : 'h-14'}`;
          if (isRevealed)
            return (
              <div key={i} style={tileH} className={`${base} select-tile-reveal bg-amber-50 border-[3px] border-amber-500 text-amber-950 font-extrabold break-words ${big ? (rows > 4 ? 'text-xl' : 'text-3xl') : 'text-[14px]'} leading-tight`}>
                🎉 {name}
              </div>
            );
          if (isUsed)
            return (
              <div key={i} style={tileH} className={`${base} bg-slate-200 text-slate-500 font-semibold ${big ? 'text-xl' : 'text-[12px]'}`} title={name}>
                {short(name)}
              </div>
            );
          return (
            <div
              key={i}
              style={tileH}
              className={`${base} font-extrabold ${big ? (rows > 4 ? 'text-2xl' : 'text-4xl') : 'text-[20px]'} shadow-[inset_0_-3px_0_rgba(0,0,0,.25)] ${
                isLit ? 'bg-amber-300 text-blue-950 scale-[1.06] ring-4 ring-amber-400' : 'bg-gradient-to-b from-blue-900 to-[#172e6e] text-amber-200'
              }`}
            >
              {i + 1}
            </div>
          );
        })}
      </div>
      <div className={`flex items-center justify-center font-extrabold text-blue-900 min-h-[44px] ${big ? 'text-5xl' : 'text-[26px]'}`} aria-live="polite">
        {revealed !== null ? `🎉 ${order[revealed]}` : running ? '' : <span className="text-[15px] font-semibold text-slate-500">Press Go</span>}
      </div>
      <div className="flex items-center justify-center gap-2">
        <button type="button" onClick={go} disabled={running || open.length === 0} className={`${goBtn} ${big ? 'text-2xl px-12 py-3' : ''}`}>
          {running ? '…' : 'Go'}
        </button>
        <button type="button" onClick={newBoard} disabled={running} className={btn}>
          <RotateCcw className="w-3.5 h-3.5" /> New board
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Tab

export const SelectTab: React.FC<{
  classSelect: React.ReactNode;
  absentList: React.ReactNode;
  emptyList: React.ReactNode;
  names: string[];
  present: string[];
  picked: string[];
  removePicked: boolean;
  onRemovePicked: (v: boolean) => void;
  mode: SelectMode;
  onMode: (m: SelectMode) => void;
  sound: boolean;
  onSound: (v: boolean) => void;
  speed: SelectSpeed;
  onSpeed: (s: SelectSpeed) => void;
  full: boolean;
  onFull: (v: boolean) => void;
  onPicked: (name: string) => void;
  onReset: () => void;
  title: string;
  /** Inside Tools → Random the sound button sits on the row above. */
  hideSound?: boolean;
}> = (p) => {
  const { present, picked, removePicked } = p;
  const pool = removePicked ? present.filter((n) => !picked.includes(n)) : present;
  const [current, setCurrent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const pickedHere = picked.filter((n) => present.includes(n)).length;

  const quickPick = () => {
    const name = pickName(pool, current);
    if (!name) return;
    setCurrent(name);
    if (p.sound) playTada();
    p.onPicked(name);
  };
  const counts = removePicked ? `${pickedHere} picked · ${pool.length} left` : `${present.length} in the draw`;
  const allDone = removePicked && pool.length === 0 && present.length > 0;

  const stage =
    p.mode === 'wheel' ? (
      <Wheel pool={pool} sound={p.sound} speed={p.speed} big={p.full} resetTick={resetTick} onPicked={p.onPicked} onSpinning={setBusy} />
    ) : p.mode === 'board' ? (
      <Board present={present} picked={picked} removePicked={removePicked} sound={p.sound} speed={p.speed} big={p.full} resetTick={resetTick} onPicked={p.onPicked} onSpinning={setBusy} />
    ) : (
      <div className="text-center">
        <div className={`min-h-[96px] flex items-center justify-center px-2 py-4 leading-tight font-extrabold text-blue-900 break-words ${p.full ? 'text-8xl' : 'text-[44px]'}`} aria-live="polite">
          {current ?? <span className="text-[16px] font-semibold text-slate-500">Press Pick</span>}
        </div>
        <button type="button" onClick={quickPick} disabled={pool.length === 0} className={`${goBtn} ${p.full ? 'text-2xl px-12 py-3' : ''}`}>
          Pick
        </button>
      </div>
    );

  const footer = (
    <div className="mt-3 text-center">
      <div className="text-[12px] text-slate-500 mb-2">{counts}</div>
      {allDone && <div className="text-[12px] text-slate-500 mb-2">Everyone has been picked. Press Reset to start again.</div>}
      <div className="flex items-center justify-center gap-2 mb-3">
        {removePicked && (
          <button type="button" onClick={() => { setCurrent(null); setResetTick((t) => t + 1); p.onReset(); }} disabled={busy} className={btn}>
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        )}
        <button type="button" onClick={() => p.onFull(!p.full)} disabled={busy} className={btn}>
          {p.full ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />} {p.full ? 'Close full screen' : 'Full screen'}
        </button>
      </div>
      {removePicked && p.mode !== 'board' && !p.full && (
        <div className="flex flex-wrap justify-center gap-1">
          {present.map((n) => {
            const gone = picked.includes(n);
            return (
              <span key={n} className={`px-2 py-0.5 rounded-full text-[11.5px] ${gone ? 'bg-slate-100 text-slate-500 line-through' : 'bg-indigo-50 text-indigo-900'}`}>
                {n}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {p.classSelect}
        <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label="How to pick">
          {(
            [
              ['quick', 'Quick'],
              ['wheel', 'Wheel'],
              ['board', 'Board'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" role="radio" aria-checked={p.mode === m} disabled={busy} onClick={() => p.onMode(m)} className={seg(p.mode === m)}>
              {label}
            </button>
          ))}
        </div>
        {p.mode !== 'quick' && (
          <div className="inline-flex items-center gap-1.5" title="How long the wheel or board takes to pick">
            <Timer className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label="How long it takes">
              {(Object.keys(SELECT_SPEEDS) as SelectSpeed[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  role="radio"
                  aria-checked={p.speed === sp}
                  title={`About ${SELECT_SPEEDS[sp].ms / 1000} s`}
                  disabled={busy}
                  onClick={() => p.onSpeed(sp)}
                  className={seg(p.speed === sp)}
                >
                  {SELECT_SPEEDS[sp].label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[12.5px]" role="radiogroup" aria-label="After a pick">
          {(
            [
              [false, 'Keep names'],
              [true, 'Remove names'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={removePicked === v}
              title={v ? 'No repeats until you press Reset' : 'Anyone can come up again'}
              disabled={busy}
              onClick={() => p.onRemovePicked(v)}
              className={seg(removePicked === v)}
            >
              {label}
            </button>
          ))}
        </div>
        {!p.hideSound && (
        <button
          type="button"
          onClick={() => p.onSound(!p.sound)}
          aria-pressed={p.sound}
          title="Sound for Select (this device)"
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-[12.5px] font-semibold hover:bg-slate-50 cursor-pointer"
        >
          {p.sound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-red-600" />} Sound {p.sound ? 'on' : 'off'}
        </button>
        )}
      </div>
      {p.names.length === 0 ? (
        p.emptyList
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[230px_1fr] gap-4 items-start">
          {p.absentList}
          <div>
            {/* Same elements in or out of full screen, so a spin or the board isn't lost when switching. */}
            <div
              className={p.full ? 'fixed inset-0 z-[60] bg-white flex flex-col p-8 overflow-auto' : ''}
              role={p.full ? 'dialog' : undefined}
              aria-label={p.full ? p.title : undefined}
            >
              {p.full && (
                <div className="flex items-center justify-between mb-4">
                  <div className="text-3xl font-extrabold text-blue-900">{p.title}</div>
                  <div className="text-sm text-slate-500">Esc to close</div>
                </div>
              )}
              <div className={p.full ? 'flex-1 flex flex-col justify-center' : ''}>{stage}</div>
              {footer}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
