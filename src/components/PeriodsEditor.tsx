// Theme editor → Periods & times: quick picks (A–H) and every setting as its own switch.

import React, { useEffect } from 'react';
import { usePlannerStore } from '../store/usePlannerStore';
import {
  DEFAULT_PERIOD_LOOK,
  PERIOD_PRESETS,
  type BreakStyle,
  type NowColour,
  type NowLabel,
  type NowOutline,
  type NowProgress,
  type NowShape,
  type PeriodColours,
  type PeriodLabelStyle,
  type PeriodLook,
  type PeriodNames,
  type ScreenLook,
} from '../periods/look';
import { labelCells } from '../periods/render';
import { installPeriodCss } from '../periods/NowMarker';
import { installThemeFonts } from '../themes/fonts';
import { Row, Seg } from './themeEditorParts';
import type { PeriodRow } from '../types/planner';

const SAMPLE: PeriodRow = { id: 'P1', label: 'P1', kind: 'period', start: '8:50', end: '10:05', acceptsCourses: true };

const STYLES: [PeriodLabelStyle, string][] = [
  ['classic', 'Classic (two columns)'],
  ['range', 'Name + times'],
  ['badge', 'Number badge'],
  ['timeline', 'Timeline'],
  ['digital', 'Digital clock'],
  ['board', 'Departure board'],
  ['clock', 'Clock face'],
  ['ink', 'Planner ink'],
];

/** A tiny live sample of a look (the same HTML as the timetable). */
const Sample: React.FC<{ look: PeriodLook }> = ({ look }) => {
  const c = labelCells(SAMPLE, { start: SAMPLE.start, end: SAMPLE.end }, look, '24', 1);
  return (
    <span className="pt-sample" data-pt={look.style}>
      <span className={`tt-time-col ${c.cls}`} style={Object.fromEntries(c.style.split(';').filter(Boolean).map((kv) => kv.split(':')))}>
        <span dangerouslySetInnerHTML={{ __html: c.html }} />
      </span>
      {!c.merged && <span className="pt-sample-sub" dangerouslySetInnerHTML={{ __html: c.subHtml ?? '' }} />}
    </span>
  );
};

const Check: React.FC<{ checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }> = ({ checked, onChange, children }) => (
  <label className="th-check compact">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {children}
  </label>
);

function Select<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <select className="th-select" value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export const PeriodsEditor: React.FC<{
  look: PeriodLook | undefined;
  onChange: (look: PeriodLook) => void;
  changed: boolean;
}> = ({ look: given, onChange, changed }) => {
  const look = given ?? DEFAULT_PERIOD_LOOK;
  const periods = usePlannerStore((s) => s.workspace.binders[s.workspace.activeBinderId]?.periods ?? []);
  useEffect(() => {
    installPeriodCss();
    installThemeFonts();
  }, []);
  const set = (patch: Partial<PeriodLook>) => onChange({ ...look, ...patch });
  const setBreaks = (patch: Partial<PeriodLook['breaks']>) => onChange({ ...look, breaks: { ...look.breaks, ...patch } });
  const setNow = (patch: Partial<PeriodLook['now']>) => onChange({ ...look, now: { ...look.now, ...patch } });
  const n = look.now;

  return (
    <>
      <div className="th-sec">
        Periods &amp; times {changed && <b className="th-changed">changed</b>}
      </div>
      <div className="th-note">Quick picks. Pick one, then change anything below.</div>
      <div className="pt-picks">
        {PERIOD_PRESETS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            className={`pt-pick${look.preset === p.id ? ' on' : ''}`}
            aria-pressed={look.preset === p.id}
            title={p.blurb}
            onClick={() => onChange(structuredClone({ ...p.look, customColours: look.customColours }))}
          >
            <Sample look={p.look} />
            <span className="pt-pick-name">
              {String.fromCharCode(65 + i)} · {p.name}
            </span>
          </button>
        ))}
      </div>

      <Row label="Label style">
        <Select label="Label style" value={look.style} options={STYLES} onChange={(style) => set({ style })} />
      </Row>
      {look.style === 'digital' && (
        <Row label="Clock screen">
          <Seg<ScreenLook> label="Clock screen" value={look.screen} onChange={(screen) => set({ screen })} options={[['paper', 'Paper'], ['watch', 'Watch'], ['dark', 'Dark']]} />
        </Row>
      )}
      {look.style === 'board' && (
        <Row label="Board">
          <Seg<ScreenLook> label="Board" value={look.screen === 'dark' ? 'dark' : 'paper'} onChange={(screen) => set({ screen })} options={[['paper', 'Light'], ['dark', 'Dark']]} />
        </Row>
      )}
      <Row label="Period column">
        <Seg<'slim' | 'wide'> label="Period column" value={look.column} onChange={(column) => set({ column })} options={[['slim', 'Slim'], ['wide', 'Wide']]} />
      </Row>
      <Row label="Period names">
        <Seg<PeriodNames> label="Period names" value={look.names} onChange={(names) => set({ names })} options={[['typed', 'As typed'], ['long', 'Period 1'], ['number', '1']]} />
      </Row>
      <div className="th-cols">
        <Check checked={look.showStart} onChange={(showStart) => set({ showStart })}>Start time</Check>
        <Check checked={look.showEnd} onChange={(showEnd) => set({ showEnd })}>End time</Check>
        <Check checked={look.showLate} onChange={(showLate) => set({ showLate })}>Late finish (10:10)</Check>
        <Check checked={look.showLength} onChange={(showLength) => set({ showLength })}>Length (75 min)</Check>
        <Check checked={look.leadingZero} onChange={(leadingZero) => set({ leadingZero })}>Leading zero (08:50)</Check>
        <Check checked={look.rowHeights === 'length'} onChange={(v) => set({ rowHeights: v ? 'length' : 'fixed' })}>Rows by lesson length</Check>
      </div>
      <div className="th-note">13:45 or 1:45 pm is set per timetable in ⚙ Settings → Timetable → Edit schedule.</div>
      <Row label="Period colours">
        <Select<PeriodColours>
          label="Period colours"
          value={look.colours}
          onChange={(colours) => set({ colours })}
          options={[['off', 'Off'], ['theme', 'Theme colour'], ['rainbow', 'Rainbow'], ['cover', 'Match the cover'], ['custom', 'Pick my own']]}
        />
      </Row>
      {look.colours === 'custom' && (
        <div className="th-cols">
          {periods
            .filter((p) => p.kind !== 'divider')
            .map((p) => (
              <label key={p.id} className="th-color">
                <span>{p.label}</span>
                <input
                  type="color"
                  value={look.customColours[p.id] ?? '#1d4ed8'}
                  aria-label={`${p.label} colour`}
                  onChange={(e) => set({ customColours: { ...look.customColours, [p.id]: e.target.value } })}
                />
              </label>
            ))}
        </div>
      )}

      <div className="th-sub">Breaks &amp; lunch</div>
      <Row label="Style">
        <Seg<BreakStyle> label="Break style" value={look.breaks.style} onChange={(style) => setBreaks({ style })} options={[['band', 'Band'], ['striped', 'Striped'], ['dashed', 'Dashed'], ['line', 'Line']]} />
      </Row>
      <div className="th-cols">
        <Check checked={look.breaks.times} onChange={(times) => setBreaks({ times })}>Break times</Check>
        <Check checked={look.breaks.icons} onChange={(icons) => setBreaks({ icons })}>Icons ☕ 🍎</Check>
        <Check checked={look.breaks.countdown} onChange={(countdown) => setBreaks({ countdown })}>Break countdown</Check>
      </div>

      <div className="th-sub">Now marker (screen only)</div>
      <Check checked={n.on} onChange={(on) => setNow({ on })}>
        <b>Show the Now marker</b>
      </Check>
      {n.on && (
        <div className="pt-now-opts">
          <Row label="Outline">
            <Select<NowOutline> label="Outline" value={n.outline} onChange={(outline) => setNow({ outline })} options={[['off', 'Off'], ['solid', 'Solid'], ['dashed', 'Dashed'], ['glow', 'Glow'], ['pulse', 'Pulse']]} />
          </Row>
          <Row label="Time label">
            <Select<NowLabel> label="Time label" value={n.label} onChange={(label) => setNow({ label })} options={[['off', 'Off'], ['left', '35 min left'], ['ends', 'Ends 11:40'], ['countdown', '34:59 countdown']]} />
          </Row>
          {n.label !== 'off' && (
            <Row label="Label sits on">
              <Seg label="Label sits on" value={n.labelPlace} onChange={(labelPlace) => setNow({ labelPlace })} options={[['lesson', 'Lesson'], ['period', 'Period label']]} />
            </Row>
          )}
          {n.label !== 'off' && n.labelPlace === 'lesson' && (
            <Row label="Label shape">
              <Select<NowShape> label="Label shape" value={n.shape} onChange={(shape) => setNow({ shape })} options={[['chip', 'Chip'], ['ribbon', 'Corner ribbon'], ['digital', 'Digital box'], ['note', 'Handwritten note']]} />
            </Row>
          )}
          <Row label="Progress">
            <Select<NowProgress> label="Progress" value={n.progress} onChange={(progress) => setNow({ progress })} options={[['off', 'Off'], ['bar', 'Bar'], ['ring', 'Countdown ring'], ['sweep', 'Time sweep'], ['line', 'Line at the time now']]} />
          </Row>
          <Row label="Colour">
            <span className="flex items-center gap-1.5">
              <Select<NowColour> label="Now marker colour" value={n.colour} onChange={(colour) => setNow({ colour })} options={[['theme', 'Theme (today)'], ['red', 'Red'], ['class', 'Class colour'], ['custom', 'Pick…']]} />
              {n.colour === 'custom' && <input type="color" value={n.customColour} onChange={(e) => setNow({ customColour: e.target.value })} aria-label="Now marker colour" />}
            </span>
          </Row>
          <div className="th-cols">
            <Check checked={n.highlightLabel} onChange={(highlightLabel) => setNow({ highlightLabel })}>Highlight period label</Check>
            <Check checked={n.fillLabel} onChange={(fillLabel) => setNow({ fillLabel })}>Fill period label</Check>
            <Check checked={n.amber} onChange={(amber) => setNow({ amber })}>Amber in last 5 min</Check>
            <Check checked={n.nextUp} onChange={(nextUp) => setNow({ nextUp })}>“Next up” chip</Check>
          </div>
        </div>
      )}
    </>
  );
};
