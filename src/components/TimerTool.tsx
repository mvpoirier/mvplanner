// Tools → Timer: the tab, the small pill on the binder while it runs, the full-screen clock,
// and the ticker that plays the chimes (mounted once in App, so it runs with Tools closed).

import React, { useEffect, useState } from 'react';
import { Maximize2, Pause, Play, Plus, RotateCcw, SkipForward, Timer, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { elapsedOf, quickTimer, takeLocalPresets, useTimerStore } from '../store/timerStore';
import { usePlannerStore } from '../store/usePlannerStore';
import { eventKey, eventsBetween, formatClock, nextEvent, timerAt, totalMs, type TimerConfig, type TimerEvent } from '../engine/testTimer';
import { playAlarm, playChime, playStageChime, unlockAudio } from '../services/sounds';
import { peekDesktopApp } from '../platform/desktop';
import { useModal } from '../hooks/useModal';

function describe(e: TimerEvent, cfg: TimerConfig): string {
  if (e.kind === 'stage') return `${cfg.stages[e.stageIdx]?.label || `Stage ${e.stageIdx + 1}`} starts`;
  if (e.kind === 'warning') return `${e.minutes} min left`;
  return "Time's up";
}

/**
 * Plays and shows every chime due between the last check and now (each one once), and marks
 * the run as checked. Used by the ticker and by Skip stage.
 */
export function announceDue(showToast: (msg: string) => void): void {
  const st = useTimerStore.getState();
  const run = st.run;
  if (!run) return;
  const el = elapsedOf(run);
  const fired = new Set(run.fired ?? []);
  const events = eventsBetween(run.cfg, run.checkedMs, el).filter((e) => !fired.has(eventKey(e)));
  const done = timerAt(run.cfg, el).done;
  for (const e of events) {
    fired.add(eventKey(e));
    if (!st.muted) {
      if (e.kind === 'end') {
        if (run.cfg.alarm) playAlarm();
        else playChime();
      } else if (e.kind === 'stage') playStageChime();
      else playChime();
    }
    const msg = `${run.cfg.name ? `${run.cfg.name}: ` : ''}${describe(e, run.cfg)}`;
    showToast(msg);
    const d = peekDesktopApp();
    if (d?.fs) void d.notification?.show({ body: msg }).catch(() => undefined);
  }
  const next = { ...run, checkedMs: el, fired: [...fired] };
  useTimerStore.setState({
    run: done ? { ...next, bankedMs: el, resumedAt: null, done: true } : next,
    tick: st.tick + 1,
  });
}

/** Runs in App: checks the clock, plays chimes and shows a message for each event. */
export function useTimerTicker(showToast: (msg: string) => void): void {
  const running = useTimerStore((s) => !!s.run && !!s.run.resumedAt && !s.run.done);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const run = useTimerStore.getState().run;
      if (!run || !run.resumedAt) return;
      announceDue(showToast);
    }, 250);
    return () => window.clearInterval(id);
  }, [running, showToast]);
}

/** Live status for display (re-renders on each tick). */
function useTimerView() {
  const run = useTimerStore((s) => s.run);
  useTimerStore((s) => s.tick);
  if (!run) return null;
  const el = elapsedOf(run);
  const st = timerAt(run.cfg, el);
  const next = nextEvent(run.cfg, el);
  return { run, el, st, next, paused: !run.resumedAt && !run.done };
}

const btn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer bg-white';
const primary = 'flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer';

const Controls: React.FC<{ large?: boolean }> = ({ large }) => {
  const v = useTimerView();
  const { pause, resume, addMinute, skipStage, reset, setBig, muted, setMuted } = useTimerStore();
  const showToast = usePlannerStore((s) => s.showToast);
  if (!v) return null;
  const size = large ? 'text-lg px-5 py-2.5' : '';
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {!v.run.done &&
        (v.paused ? (
          <button type="button" className={`${primary} ${size}`} onClick={() => { unlockAudio(); resume(); }}>
            <Play className="w-4 h-4" /> Resume
          </button>
        ) : (
          <button type="button" className={`${primary} ${size}`} onClick={pause}>
            <Pause className="w-4 h-4" /> Pause
          </button>
        ))}
      {!v.run.done && (
        <button type="button" className={`${btn} ${size}`} onClick={addMinute}>
          <Plus className="w-4 h-4" /> 1 min
        </button>
      )}
      {!v.run.done && v.st.stageIdx < v.run.cfg.stages.length - 1 && (
        <button
          type="button"
          className={`${btn} ${size}`}
          onClick={() => {
            skipStage();
            announceDue(showToast);
          }}
        >
          <SkipForward className="w-4 h-4" /> Skip stage
        </button>
      )}
      <button type="button" className={`${btn} ${size}`} onClick={reset}>
        <RotateCcw className="w-4 h-4" /> Reset
      </button>
      <button
        type="button"
        className={`${btn} ${size}`}
        onClick={() => setMuted(!muted)}
        aria-pressed={!muted}
        title={muted ? 'Timer sounds are off (messages still show)' : 'Timer sounds are on'}
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />} {muted ? 'Sound off' : 'Sound on'}
      </button>
      {!large && (
        <button type="button" className={btn} onClick={() => setBig(true)}>
          <Maximize2 className="w-4 h-4" /> Full screen
        </button>
      )}
    </div>
  );
};

const Clock: React.FC<{ large?: boolean }> = ({ large }) => {
  const v = useTimerView();
  if (!v) return null;
  const { run, st, next } = v;
  const stage = run.cfg.stages[st.stageIdx];
  const pct = st.stageMs ? Math.min(100, 100 - (st.stageLeftMs / st.stageMs) * 100) : 100;
  const ends = new Date(Date.now() + st.totalLeftMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div className="text-center">
      <div className={`${large ? 'text-3xl' : 'text-[13px]'} font-bold text-slate-600`}>
        {run.done
          ? "Time's up"
          : `${run.cfg.stages.length > 1 ? `Stage ${st.stageIdx + 1} of ${run.cfg.stages.length} · ` : ''}${stage?.label || 'Timer'}${v.paused ? ' · paused' : ''}`}
      </div>
      <div
        className={`font-extrabold tabular-nums tracking-tight ${run.done ? 'text-red-600' : 'text-blue-900'} ${large ? 'text-[22vw] leading-none my-4' : 'text-[72px] leading-tight'}`}
        aria-live="off"
      >
        {formatClock(st.stageLeftMs)}
      </div>
      <div className={`${large ? 'h-4 mx-[10vw]' : 'h-2 mx-6'} bg-slate-200 rounded-full overflow-hidden`}>
        <div className="h-full bg-blue-900 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      {!run.done && (
        <div className={`${large ? 'text-xl mt-4' : 'text-[11.5px] mt-1.5'} text-slate-500`}>
          {next && next.kind !== 'end' ? `Next: ${describe(next, run.cfg)} in ${formatClock(next.at - v.el)} · ` : ''}Ends {ends}
        </div>
      )}
    </div>
  );
};

const NO_PRESETS: TimerConfig[] = [];

/** The Timer tab inside Tools. */
export const TimerTab: React.FC = () => {
  const { config, run, setConfig, start } = useTimerStore();
  const presets = usePlannerStore((s) => s.workspace.timerPresets) ?? NO_PRESETS;
  const timerMuted = useTimerStore((s) => s.muted);
  const setTimerMuted = useTimerStore((s) => s.setMuted);
  const saveTimerPreset = usePlannerStore((s) => s.saveTimerPreset);
  const deletePreset = usePlannerStore((s) => s.deleteTimerPreset);
  const addTimerPresets = usePlannerStore((s) => s.addTimerPresets);
  // Timers saved on this device before they synced join the shared list.
  useEffect(() => {
    const local = takeLocalPresets();
    if (local.length) addTimerPresets(local);
  }, [addTimerPresets]);
  const savePreset = (name: string) => {
    const saved = { ...config, name };
    setConfig(saved);
    saveTimerPreset(saved);
  };
  const [saveName, setSaveName] = useState<string | null>(null);
  const cfg = config;
  const edit = (patch: Partial<TimerConfig>) => setConfig({ ...cfg, ...patch });
  const setStage = (i: number, patch: Partial<TimerConfig['stages'][number]>) =>
    edit({ stages: cfg.stages.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const lastMin = cfg.stages.at(-1)?.minutes ?? 0;
  const num = 'w-14 rounded-md border border-slate-300 px-1.5 py-1 text-[12.5px] text-right';

  return (
    <div className="space-y-4">
      {run ? (
        <div className="space-y-3 py-2">
          <Clock />
          <Controls />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={presets.some((p) => p.name === cfg.name) ? cfg.name : ''}
              onChange={(e) => {
                const p = presets.find((x) => x.name === e.target.value);
                if (p) setConfig(structuredClone(p));
              }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[13px] font-semibold cursor-pointer"
              aria-label="Saved timers"
            >
              <option value="">{presets.length ? 'Saved timers…' : 'No saved timers yet'}</option>
              {presets.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name} ({Math.round(totalMs(p) / 60000)} min)
                </option>
              ))}
            </select>
            {saveName === null ? (
              <button type="button" className={btn} onClick={() => setSaveName(cfg.name || 'Test')}>
                Save as…
              </button>
            ) : (
              <form
                className="flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (saveName.trim()) savePreset(saveName.trim());
                  setSaveName(null);
                }}
              >
                <input autoFocus value={saveName} onChange={(e) => setSaveName(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1 text-[12.5px] w-36" aria-label="Name" />
                <button type="submit" className={btn}>Save</button>
              </form>
            )}
            {presets.some((p) => p.name === cfg.name) && (
              <button type="button" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer" title={`Delete "${cfg.name}"`} aria-label={`Delete saved timer ${cfg.name}`} onClick={() => deletePreset(cfg.name)}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="ml-auto flex items-center gap-1 text-[12px] text-slate-500">
              Quick:
              {[5, 10, 15, 30].map((m) => (
                <button key={m} type="button" className="px-2 py-1 rounded-md border border-slate-300 font-semibold hover:bg-slate-50 cursor-pointer" onClick={() => { unlockAudio(); start(quickTimer(m)); }}>
                  {m}
                </button>
              ))}
              min
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Stages (one after another)</div>
              {cfg.stages.map((s, i) => (
                <div key={i} className="flex items-center gap-1.5 mb-1.5">
                  <span className="w-4 text-slate-500">{i + 1}.</span>
                  <input value={s.label} onChange={(e) => setStage(i, { label: e.target.value })} className="flex-1 min-w-0 rounded-md border border-slate-300 px-2 py-1 text-[12.5px]" aria-label={`Stage ${i + 1} name`} />
                  <input type="number" min={1} max={300} value={s.minutes} onChange={(e) => setStage(i, { minutes: Math.max(1, Math.min(300, Number(e.target.value) || 1)) })} className={num} aria-label={`Stage ${i + 1} minutes`} />
                  <span className="text-slate-500">min</span>
                  {cfg.stages.length > 1 && (
                    <button type="button" className="p-1 text-slate-500 hover:text-red-600 cursor-pointer" aria-label={`Remove stage ${i + 1}`} onClick={() => edit({ stages: cfg.stages.filter((_, k) => k !== i) })}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {cfg.stages.length < 8 && (
                <button type="button" className="text-[12px] font-semibold text-blue-800 hover:underline cursor-pointer" onClick={() => edit({ stages: [...cfg.stages, { label: `Stage ${cfg.stages.length + 1}`, minutes: 10 }] })}>
                  + Add stage
                </button>
              )}
            </div>
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Warnings in the last stage</div>
              {cfg.warnings.map((w, i) => (
                <div key={i} className="flex items-center gap-1.5 mb-1.5">
                  <span>🔔</span>
                  <input type="number" min={1} max={300} value={w} onChange={(e) => edit({ warnings: cfg.warnings.map((x, k) => (k === i ? Math.max(1, Math.min(300, Number(e.target.value) || 1)) : x)) })} className={num} aria-label={`Warning ${i + 1} minutes left`} />
                  <span className="text-slate-500">min left</span>
                  {w >= lastMin && <span className="text-[10.5px] text-amber-700">longer than the last stage</span>}
                  <button type="button" className="ml-auto p-1 text-slate-500 hover:text-red-600 cursor-pointer" aria-label={`Remove warning ${i + 1}`} onClick={() => edit({ warnings: cfg.warnings.filter((_, k) => k !== i) })}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {cfg.warnings.length < 8 && (
                <button type="button" className="text-[12px] font-semibold text-blue-800 hover:underline cursor-pointer" onClick={() => edit({ warnings: [...cfg.warnings, 1] })}>
                  + Add warning
                </button>
              )}
              <label className="flex items-center gap-1.5 mt-2 cursor-pointer">
                <input type="checkbox" className="accent-blue-800 w-4 h-4" checked={cfg.alarm} onChange={(e) => edit({ alarm: e.target.checked })} />⏰ Long alarm when time's up (off: one short chime)
              </label>
              <label className="flex items-center gap-1.5 mt-1 cursor-pointer">
                <input type="checkbox" className="accent-blue-800 w-4 h-4" checked={!timerMuted} onChange={(e) => setTimerMuted(!e.target.checked)} />🔊 Timer sounds (off: messages only)
              </label>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button type="button" className={`${primary} text-[14px] px-6 py-2`} onClick={() => { unlockAudio(); start(); }}>
              <Play className="w-4 h-4" /> Start · {formatClock(totalMs(cfg))}
            </button>
            <button type="button" className={btn} title="Plays the chime even when sound is muted, so you can check the volume" onClick={() => { unlockAudio(); playChime(); }}>
              Test sound
            </button>
          </div>
          <div className="text-[11px] text-slate-500 text-center">
            A new stage plays three rising notes, a warning two notes. The timer keeps running when you close Tools. Saved timers sync with your timetables (sync file and backups).
          </div>
        </>
      )}
    </div>
  );
};

/** Small pill on the binder while a timer runs (click to open full screen). */
export const TimerPill: React.FC = () => {
  const v = useTimerView();
  const setBig = useTimerStore((s) => s.setBig);
  const reset = useTimerStore((s) => s.reset);
  if (!v) return null;
  const label = v.run.done ? "Time's up" : v.run.cfg.stages[v.st.stageIdx]?.label || 'Timer';
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 rounded-full bg-blue-900 text-white shadow-lg pl-1 pr-1">
      <button type="button" onClick={() => setBig(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-bold tabular-nums cursor-pointer" title="Show the timer full screen">
        <Timer className="w-4 h-4" />
        {label} · {v.run.done ? '0:00' : formatClock(v.st.stageLeftMs)}
        {v.paused && <span className="font-medium opacity-80">(paused)</span>}
      </button>
      {v.run.done && (
        <button type="button" onClick={reset} className="p-1 rounded-full hover:bg-white/20 cursor-pointer" aria-label="Close timer">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

/** Full-screen clock for the projector. */
export const TimerBig: React.FC = () => {
  const big = useTimerStore((s) => s.big);
  const run = useTimerStore((s) => s.run);
  const setBig = useTimerStore((s) => s.setBig);
  // Counts as an open window: binder shortcuts pause, Tab stays inside, and Esc closes only this.
  const panelRef = useModal<HTMLDivElement>(big && !!run, () => setBig(false));
  if (!big || !run) return null;
  return (
    <div ref={panelRef} className="fixed inset-0 z-[80] bg-white flex flex-col items-center justify-center p-8" role="dialog" aria-modal="true" aria-label="Timer">
      <button type="button" onClick={() => setBig(false)} className="absolute top-5 right-6 text-slate-500 hover:text-slate-700 text-sm cursor-pointer">
        Esc to close ✕
      </button>
      {run.cfg.name && <div className="text-2xl font-bold text-slate-500 mb-2">{run.cfg.name}</div>}
      <div className="w-full">
        <Clock large />
      </div>
      <div className="mt-8">
        <Controls large />
      </div>
    </div>
  );
};
