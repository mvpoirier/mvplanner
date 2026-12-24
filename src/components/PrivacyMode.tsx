// Privacy mode (v1.28.0): hides lesson plans, notes and events on screen, for example while
// Tools are on the projector. Class names, colours and times stay. H or the eye button toggles it.
// • usePrivacyMode: puts .privacy-on on <html> (privacy.css does the blur), runs the auto-hide
//   timer, and stops double-click / right-click / Enter / taps from opening hidden content.
// • PrivacyPill: the small "Private · plans hidden" pill at the bottom while hidden.
// • PrivacySettings: the settings pop-up (opened from the eye button's right-click, the pill's ⚙,
//   the ☰ menu or the phone's More tab through openPrivacySettings()).

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Settings2, X } from 'lucide-react';
import { AUTO_HIDE_CHOICES, PRIVATE_HINT, setPrivate, togglePrivate, updatePrivacy, usePrivacy } from '../store/privacy';
import { usePlannerStore } from '../store/usePlannerStore';
import { useModal } from '../hooks/useModal';

const OPEN_EVENT = 'mvp-privacy-settings';

export function openPrivacySettings(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

let lastHint = 0;
/** "Plans are hidden…" toast, at most once every two seconds. */
export function privateHint(): void {
  const now = Date.now();
  if (now - lastHint < 2000) return;
  lastHint = now;
  usePlannerStore.getState().showToast(PRIVATE_HINT);
}

// Places where a click, double-click, right-click or Enter would open or change hidden content.
const GUARD_EDIT = '.tt-table, .notes-panel-body, .tasks-panel, .binder-search-results';
const GUARD_TAP =
  '.notes-panel-body, .tasks-panel, .binder-search-results, .ph-card, .ph-free, .ph-divider, .ph-wc, .ph-summary, .ph-wnotes, .ph-panel, .cell-trash';

/** Toggle, auto-hide and guards. Call once, in App. */
export function usePrivacyMode(): boolean {
  const { hidden, autoMin } = usePrivacy();

  useEffect(() => {
    document.documentElement.classList.toggle('privacy-on', hidden);
  }, [hidden]);

  // Auto-hide after no mouse, keyboard or touch use
  useEffect(() => {
    if (hidden || autoMin === 0) return;
    let last = Date.now();
    const seen = () => {
      last = Date.now();
    };
    const evs = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    evs.forEach((ev) => window.addEventListener(ev, seen, { capture: true, passive: true }));
    const t = window.setInterval(() => {
      if (Date.now() - last >= autoMin * 60_000) setPrivate(true);
    }, 5_000);
    return () => {
      evs.forEach((ev) => window.removeEventListener(ev, seen, { capture: true }));
      window.clearInterval(t);
    };
  }, [hidden, autoMin]);

  // While hidden: nothing inside the timetable or notes opens
  useEffect(() => {
    if (!hidden) return;
    const inside = (e: Event, sel: string) => (e.target as Element | null)?.closest?.(sel);
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      privateHint();
    };
    const onDbl = (e: MouseEvent) => {
      if (inside(e, GUARD_EDIT)) block(e);
    };
    const onCtx = (e: MouseEvent) => {
      if (inside(e, `${GUARD_EDIT}, .ph-card, .ph-free`)) block(e);
    };
    const onClick = (e: MouseEvent) => {
      if (inside(e, GUARD_TAP)) block(e);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === 'F2' || e.key === ' ') && inside(e, GUARD_EDIT)) block(e);
    };
    document.addEventListener('dblclick', onDbl, true);
    document.addEventListener('contextmenu', onCtx, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('dblclick', onDbl, true);
      document.removeEventListener('contextmenu', onCtx, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [hidden]);

  return hidden;
}

/** The pill at the bottom while plans are hidden. */
export const PrivacyPill: React.FC<{ phone?: boolean; toolsOpen?: boolean }> = ({ phone, toolsOpen }) => {
  const { hidden, forced } = usePrivacy();
  if (!hidden) return null;
  if (!forced) {
    // A menu is open: plans return by themselves when it closes
    return (
      <div className={`privacy-pill${phone ? ' phone' : ''}`} role="status">
        <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Private · hidden while {toolsOpen ? 'Tools' : 'the menu'} is open</span>
      </div>
    );
  }
  return (
    <div className={`privacy-pill${phone ? ' phone' : ''}`} role="status">
      <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Private · plans hidden</span>
      <button type="button" className="privacy-pill-show" onClick={() => setPrivate(false)}>
        {phone ? 'Show' : (
          <>
            <kbd>H</kbd> to show
          </>
        )}
      </button>
      <button type="button" className="privacy-pill-gear" onClick={openPrivacySettings} aria-label="Privacy mode settings" title="Privacy mode settings">
        <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

/** The eye button's icon, for the toolbar and the phone header. */
export const PrivacyIcon: React.FC<{ className?: string }> = ({ className }) => {
  const { hidden } = usePrivacy();
  return hidden ? <EyeOff className={className} aria-hidden="true" /> : <Eye className={className} aria-hidden="true" />;
};

/** Privacy mode settings pop-up. Mounted once in App. */
export const PrivacySettings: React.FC = () => {
  const [open, setOpen] = useState(false);
  const prefs = usePrivacy();
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  const ref = useModal<HTMLDivElement>(open, () => setOpen(false));
  if (!open) return null;
  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void) => (
    <label className="privacy-row">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="privacy-switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-end p-4 pt-16" onMouseDown={() => setOpen(false)}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-title"
        className="privacy-pop"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id="privacy-title">Privacy mode</h2>
          <button type="button" className="privacy-x" onClick={() => setOpen(false)} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="privacy-sub">
          Hides lesson plans, notes and events on screen. Class names, colours and times stay. Printing, exports and Full backup are not affected.
        </p>
        <button type="button" className="privacy-main" onClick={() => setPrivate(!prefs.forced)}>
          {prefs.forced ? 'Show plans' : 'Hide plans now'} <kbd>H</kbd>
        </button>
        <div className="privacy-lab" id="privacy-auto">HIDE BY ITSELF AFTER NO USE</div>
        <div className="privacy-chips" role="radiogroup" aria-labelledby="privacy-auto">
          {AUTO_HIDE_CHOICES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={prefs.autoMin === m}
              className={prefs.autoMin === m ? 'on' : ''}
              onClick={() => updatePrivacy({ autoMin: m })}
            >
              {m === 0 ? 'Off' : `${m} min`}
            </button>
          ))}
        </div>
        {toggle('Hide while Tools or the App menu is open', prefs.onTools, (v) => updatePrivacy({ onTools: v }))}
        {toggle('Start hidden when MVPlanner opens', prefs.startHidden, (v) => updatePrivacy({ startHidden: v }))}
        <div className="privacy-foot">Kept on this device only. Reminder pop-ups leave out your lesson notes while plans are hidden.</div>
      </div>
    </div>
  );
};

/** For the H shortcut and the eye button. */
export function togglePrivacy(): void {
  togglePrivate();
}

