// The theme editor: a panel on the right while your real timetable shows the changes.
// Editing a built-in theme saves your own copy (the built-in one never changes); editing one of
// your own themes saves it in place, so you can come back and tweak it any time.

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, X } from 'lucide-react';
import { usePlannerStore } from '../store/usePlannerStore';
import { useModal } from '../hooks/useModal';
import { copyTheme, withSchoolColors } from '../themes/engine';
import { builtInTheme } from '../themes/builtins';
import { FONT_CHOICES } from '../themes/fonts';
import type {
  ClassStrength,
  ClassStyle,
  DeskPattern,
  PageCorners,
  PageTurnEffect,
  PaperPattern,
  TabColours,
  TabShape,
  ThemeColors,
  ThemeDef,
  TurnSpeed,
} from '../themes/types';
import { downloadThemeFile } from './ThemesModal';
import { useChosenCoverHex } from '../themes/useTheme';

type ColorKey = keyof ThemeColors;

const MAIN_COLORS: [ColorKey, string][] = [
  ['cover', 'Binder cover'],
  ['desk', 'Desk'],
  ['paper', 'Paper'],
  ['text', 'Text'],
  ['headTop', 'Day header'],
  ['dateRow', 'Date row'],
  ['dayRow', 'Cycle-day row'],
  ['grid', 'Grid lines'],
  ['breaks', 'Breaks'],
  ['title', 'Title banner'],
];
const MORE_COLORS: [ColorKey, string][] = [
  ['headTopText', 'Day header text'],
  ['dateRowText', 'Date row text'],
  ['dayRowText', 'Cycle-day text'],
  ['label', 'Period labels'],
  ['labelText', 'Period label text'],
  ['breaksText', 'Break text'],
  ['empty', 'Free periods'],
  ['inkBlue', 'Blue ink'],
  ['inkRed', 'Red ink'],
  ['today', 'Today'],
  ['sticky', 'Sticky notes'],
  ['stickyText', 'Sticky note text'],
];

function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="th-seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

const Row: React.FC<{ label: string; changed?: boolean; children: React.ReactNode }> = ({ label, changed, children }) => (
  <div className="th-row">
    <span>
      {label}
      {changed && <b className="th-changed">changed</b>}
    </span>
    {children}
  </div>
);

export const ThemeEditor: React.FC<{
  /** The theme to edit (a built-in theme is copied first). Null = closed. */
  theme: ThemeDef | null;
  onClose: () => void;
}> = ({ theme, onClose }) => {
  const setPreview = usePlannerStore((s) => s.setThemePreview);
  const saveCustomTheme = usePlannerStore((s) => s.saveCustomTheme);
  const setBinderTheme = usePlannerStore((s) => s.setBinderTheme);
  const showToast = usePlannerStore((s) => s.showToast);
  const chosenCover = useChosenCoverHex();
  const [draft, setDraft] = useState<ThemeDef | null>(null);
  const [moreColors, setMoreColors] = useState(false);
  const fromBuiltIn = !!theme?.builtIn;
  // What the draft started as, to mark changed settings.
  const start = useMemo(() => (theme ? (theme.builtIn ? theme : builtInTheme(theme.basedOn ?? '') ?? theme) : null), [theme]);

  useEffect(() => {
    if (!theme) {
      setDraft(null);
      return;
    }
    setDraft(theme.builtIn ? copyTheme(theme) : structuredClone(theme));
    setMoreColors(false);
  }, [theme]);

  useEffect(() => {
    if (draft) setPreview(draft);
  }, [draft, setPreview]);

  const cancel = () => {
    setPreview(null);
    onClose();
  };
  const panelRef = useModal<HTMLDivElement>(!!theme, cancel);
  if (!theme || !draft || !start) return null;

  const set = (patch: Partial<ThemeDef>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setColor = (k: ColorKey, v: string | undefined) =>
    setDraft((d) => {
      if (!d) return d;
      const colors = { ...d.colors };
      if (v === undefined) delete colors[k];
      else (colors as Record<string, string>)[k] = v;
      return { ...d, colors };
    });
  const setTabs = (patch: Partial<ThemeDef['tabs']>) => setDraft((d) => (d ? { ...d, tabs: { ...d.tabs, ...patch } } : d));
  const changed = <K extends keyof ThemeDef>(k: K) => JSON.stringify(draft[k]) !== JSON.stringify(start[k]);
  const colorChanged = (k: ColorKey) => draft.colors[k] !== start.colors[k];

  const save = () => {
    const name = draft.name.trim() || 'My theme';
    const final = { ...draft, name };
    saveCustomTheme(final);
    setBinderTheme(final.id);
    setPreview(null);
    showToast(fromBuiltIn ? `Saved “${name}” as your own theme.` : `Saved “${name}”.`);
    onClose();
  };
  const reset = () => {
    const base = builtInTheme(draft.basedOn ?? '');
    if (!base) return;
    setDraft({ ...copyTheme(base), id: draft.id, name: draft.name, basedOn: base.id });
  };
  const baseName = builtInTheme(draft.basedOn ?? '')?.name;

  const colorInput = (k: ColorKey, label: string) => {
    const optional = k === 'cover' || k === 'sticky' || k === 'stickyText';
    const value = draft.colors[k];
    const shown = value ?? (k === 'cover' ? chosenCover : k === 'sticky' ? '#fff59d' : '#1f2937');
    return (
      <label key={k} className="th-color">
        <span>
          {label}
          {colorChanged(k) && <b className="th-changed">changed</b>}
        </span>
        <span className="flex items-center gap-1.5">
          {optional && value !== undefined && (
            <button type="button" className="th-link" onClick={() => setColor(k, undefined)} title={k === 'cover' ? 'Use the cover chosen in ☰ → Look' : 'Use your own note colours'}>
              auto
            </button>
          )}
          {optional && value === undefined && <span className="text-[10px] text-slate-400">auto</span>}
          <input type="color" value={shown} onChange={(e) => setColor(k, e.target.value)} aria-label={label} />
        </span>
      </label>
    );
  };

  const fontSelect = (key: 'fontHeading' | 'fontLabels' | 'fontNotes', label: string) => (
    <Row label={label} changed={changed(key)}>
      <select className="th-select" value={draft[key]} onChange={(e) => set({ [key]: e.target.value } as Partial<ThemeDef>)} aria-label={label}>
        {FONT_CHOICES.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
      </select>
    </Row>
  );

  return (
    <aside ref={panelRef} role="dialog" aria-modal="false" aria-labelledby="th-ed-title" className="theme-editor">
      <div className="flex items-center justify-between">
        <h2 id="th-ed-title" className="text-[17px] font-bold text-slate-900">
          Edit theme
        </h2>
        <span className="flex items-center gap-2">
          <span className="th-live">● Live preview</span>
          <button type="button" onClick={cancel} aria-label="Close without saving" className="p-1 rounded hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </span>
      </div>
      {fromBuiltIn && (
        <div className="th-info">
          You’re editing <b>{theme.name}</b>, a built-in theme. Saving makes <b>your own copy</b>, so {theme.name} always stays available.
        </div>
      )}
      <input
        className="th-name"
        value={draft.name}
        maxLength={40}
        onChange={(e) => set({ name: e.target.value })}
        aria-label="Theme name"
      />
      {baseName && (
        <div className="text-[11.5px] text-slate-500 mb-1">
          Made from <b>{baseName}</b> ·{' '}
          <button type="button" className="th-link" onClick={reset}>
            Reset to {baseName}
          </button>
        </div>
      )}

      <div className="th-scroll">
        {draft.flair === 'school' && draft.schoolColors && (
          <>
            <div className="th-sec">School colours</div>
            <div className="th-cols">
              {(['Main colour', 'Second colour'] as const).map((label, i) => (
                <label key={label} className="th-color">
                  <span>{label}</span>
                  <input
                    type="color"
                    value={draft.schoolColors![i]}
                    aria-label={label}
                    onChange={(e) => {
                      const sc: [string, string] = [...draft.schoolColors!] as [string, string];
                      sc[i] = e.target.value;
                      setDraft(withSchoolColors(draft, sc[0], sc[1]));
                    }}
                  />
                </label>
              ))}
            </div>
            <div className="th-note">The whole theme is built from these two. Fine-tune any colour below.</div>
          </>
        )}
        {(draft.flair === 'seasons' || draft.basedOn === 'seasons') && (
          <label className="th-check">
            <input type="checkbox" checked={draft.flair === 'seasons'} onChange={(e) => set({ flair: e.target.checked ? 'seasons' : 'none' })} />
            Change colours with the month (winter, spring, summer, autumn)
          </label>
        )}

        <div className="th-sec">Colours</div>
        {draft.flair === 'seasons' && <div className="th-note">Seasons sets these by month. Untick “Change colours with the month” to use your own.</div>}
        <div className="th-cols">{MAIN_COLORS.map(([k, l]) => colorInput(k, l))}</div>
        <button type="button" className="th-more" onClick={() => setMoreColors((m) => !m)} aria-expanded={moreColors}>
          <ChevronDown className={`w-3.5 h-3.5 transition ${moreColors ? 'rotate-180' : ''}`} /> {moreColors ? 'Fewer colours' : 'More colours'}
        </button>
        {moreColors && <div className="th-cols">{MORE_COLORS.map(([k, l]) => colorInput(k, l))}</div>}

        <div className="th-sec">
          Class colours {changed('classStyle') && <b className="th-changed">changed</b>}
        </div>
        <div className="th-opts">
          {(
            [
              ['fill', 'Full fill'],
              ['bar', 'Accent bar'],
              ['highlight', 'Highlighter'],
              ['outline', 'Outline'],
              ['tint', 'Tint'],
              ['wash', 'Watercolour'],
              ['tape', 'Washi tape'],
            ] as [ClassStyle, string][]
          ).map(([v, l]) => (
            <button key={v} type="button" className={`th-opt ${draft.classStyle === v ? 'on' : ''}`} aria-pressed={draft.classStyle === v} onClick={() => set({ classStyle: v })}>
              <span className={`th-opt-s th-opt-${v}`} />
              {l}
            </button>
          ))}
        </div>
        <Row label="Colour strength" changed={changed('classStrength')}>
          <Seg<ClassStrength> label="Colour strength" value={draft.classStrength} onChange={(v) => set({ classStrength: v })} options={[['soft', 'Soft'], ['normal', 'Normal'], ['vivid', 'Vivid']]} />
        </Row>
        <div className="th-note">Your class colours stay yours; the theme only changes how they’re drawn.</div>

        <div className="th-sec">Text</div>
        {fontSelect('fontHeading', 'Headings')}
        {fontSelect('fontLabels', 'Dates and times')}
        {fontSelect('fontNotes', 'Lesson notes')}

        <div className="th-sec">Shape</div>
        <Row label="Corners" changed={changed('corners')}>
          <Seg label="Corners" value={draft.corners} onChange={(v) => set({ corners: v })} options={[['square', 'Square'], ['rounded', 'Rounded']]} />
        </Row>
        <Row label="Grid lines" changed={changed('gridWeight')}>
          <Seg label="Grid lines" value={draft.gridWeight} onChange={(v) => set({ gridWeight: v })} options={[['none', 'None'], ['thin', 'Thin'], ['bold', 'Bold']]} />
        </Row>
        <Row label="Sticky notes" changed={changed('sticky')}>
          <Seg label="Sticky notes" value={draft.sticky} onChange={(v) => set({ sticky: v })} options={[['paper', 'Paper + tape'], ['flat', 'Flat card'], ['pinned', 'Pinned']]} />
        </Row>
        <Row label="Rings" changed={changed('rings')}>
          <Seg label="Rings" value={draft.rings} onChange={(v) => set({ rings: v })} options={[['metal', 'Metal'], ['matching', 'Matching'], ['hidden', 'Hidden']]} />
        </Row>

        <div className="th-sec">Background</div>
        <Row label="Desk" changed={changed('deskPattern')}>
          <select className="th-select" value={draft.deskPattern} onChange={(e) => set({ deskPattern: e.target.value as DeskPattern })} aria-label="Desk pattern">
            <option value="none">Plain</option>
            <option value="glow">Soft glow</option>
            <option value="gradient">Gradient</option>
            <option value="dots">Polka dots</option>
            <option value="grid">Grid</option>
            <option value="snow">Snow</option>
            <option value="wood">Wood</option>
            <option value="cork">Cork</option>
          </select>
        </Row>
        <Row label="Paper" changed={changed('paperPattern')}>
          <select className="th-select" value={draft.paperPattern} onChange={(e) => set({ paperPattern: e.target.value as PaperPattern })} aria-label="Paper pattern">
            <option value="none">Plain</option>
            <option value="graph">Graph paper</option>
            <option value="dots">Dot grid</option>
            <option value="grain">Paper grain</option>
            <option value="chalk">Chalkboard</option>
            <option value="blueprint">Blueprint</option>
            <option value="scanlines">Screen lines</option>
          </select>
        </Row>

        <div className="th-sec">Month tabs</div>
        <Row label="Colours" changed={changed('tabs')}>
          <select className="th-select" value={draft.tabs.colours} onChange={(e) => setTabs({ colours: e.target.value as TabColours })} aria-label="Tab colours">
            <option value="rainbow">Rainbow (one per month)</option>
            <option value="one">One colour</option>
            <option value="cover">Match the cover</option>
            <option value="season">By season</option>
          </select>
        </Row>
        <div className="th-cols">
          {draft.tabs.colours === 'one' && (
            <label className="th-color">
              <span>Tab colour</span>
              <input type="color" value={draft.tabs.color} onChange={(e) => setTabs({ color: e.target.value })} aria-label="Tab colour" />
            </label>
          )}
          <label className="th-color">
            <span>Today tab</span>
            <input type="color" value={draft.tabs.today} onChange={(e) => setTabs({ today: e.target.value })} aria-label="Today tab colour" />
          </label>
        </div>
        <Row label="Shape">
          <Seg<TabShape> label="Tab shape" value={draft.tabs.shape} onChange={(v) => setTabs({ shape: v })} options={[['rounded', 'Rounded'], ['square', 'Square'], ['slim', 'Slim']]} />
        </Row>

        <div className="th-sec">Turning pages</div>
        <Row label="Page corners" changed={changed('pageCorners')}>
          <Seg<PageCorners> label="Page corners" value={draft.pageCorners} onChange={(v) => set({ pageCorners: v })} options={[['curl', 'Curl'], ['arrow', 'Arrow button'], ['hidden', 'Hidden']]} />
        </Row>
        <Row label="Page turn" changed={changed('pageTurn')}>
          <Seg<PageTurnEffect> label="Page turn" value={draft.pageTurn} onChange={(v) => set({ pageTurn: v })} options={[['flip', 'Flip'], ['slide', 'Slide'], ['fade', 'Fade'], ['instant', 'Instant']]} />
        </Row>
        {draft.pageTurn !== 'instant' && (
          <Row label="Speed" changed={changed('turnSpeed')}>
            <Seg<TurnSpeed> label="Page turn speed" value={draft.turnSpeed} onChange={(v) => set({ turnSpeed: v })} options={[['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']]} />
          </Row>
        )}
        <div className="th-note">The arrow keys and month tabs always turn pages. With “Reduce motion” on, pages fade.</div>

        {draft.flair !== 'none' && draft.flair !== 'seasons' && draft.flair !== 'school' && (
          <>
            <div className="th-sec">Extras</div>
            <label className="th-check">
              <input type="checkbox" checked onChange={() => set({ flair: 'none' })} />
              {baseName ?? 'Theme'} touches (special title, lines and notes)
            </label>
          </>
        )}
      </div>

      <div className="th-foot">
        <button type="button" className="theme-btn" onClick={cancel}>
          Cancel
        </button>
        <button type="button" className="theme-btn" onClick={() => downloadThemeFile(draft)} title="Save this theme as a file to share">
          <Download className="w-3.5 h-3.5" /> Export…
        </button>
        <button type="button" className="theme-btn primary grow" onClick={save}>
          {fromBuiltIn ? 'Save as my theme' : 'Save theme'}
        </button>
      </div>
    </aside>
  );
};
