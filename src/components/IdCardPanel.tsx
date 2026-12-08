// Print / Export → ID card options, with a live preview of the card.

import React, { useMemo, useState } from 'react';
import type { AcademicYearBinder, IdCardOptions } from '../types/planner';
import type { ThemeDef } from '../themes/types';
import { buildIdCardHTML, clampHeightMm, clampWidthMm, ID_CARD_LIMITS, ID_CARD_SIZES } from '../services/exporters/idCard';

const seg = (on: boolean) =>
  `px-2.5 py-1 font-semibold cursor-pointer ${on ? 'bg-blue-700 text-white' : 'bg-white text-slate-600 hover:text-slate-900'}`;

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={seg(value === v)} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="w-20 shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-slate-500">{label}</span>
    {children}
  </div>
);

export const IdCardPanel: React.FC<{
  binder: AcademicYearBinder;
  opts: IdCardOptions;
  onChange: (o: IdCardOptions) => void;
  /** The theme's print version, so the preview matches what prints (13.7). */
  theme?: ThemeDef | null;
}> = ({ binder, opts, onChange, theme = null }) => {
  const set = (patch: Partial<IdCardOptions>) => onChange({ ...opts, ...patch });
  const setLabel = (patch: Partial<IdCardOptions['label']>) => onChange({ ...opts, label: { ...opts.label, ...patch } });
  const presetId = ID_CARD_SIZES.find((s) => s.w === opts.widthMm && s.h === opts.heightMm)?.label;
  // Custom stays chosen while typing, even when the numbers pass through a preset size.
  const [custom, setCustom] = useState(!presetId);
  const sizeId = custom || !presetId ? 'custom' : presetId;
  // What is typed in the size boxes (cm). Sizes are saved only when they are in range; leaving a box tidies it.
  const [wDraft, setWDraft] = useState<string | null>(null);
  const [hDraft, setHDraft] = useState<string | null>(null);
  const typeSize = (which: 'w' | 'h', text: string) => {
    (which === 'w' ? setWDraft : setHDraft)(text);
    const mm = Number(text) * 10;
    if (!text.trim() || !Number.isFinite(mm)) return;
    const L = ID_CARD_LIMITS;
    if (which === 'w' && mm >= L.minW && mm <= L.maxW) set({ widthMm: clampWidthMm(mm) });
    if (which === 'h' && mm >= L.minH && mm <= L.maxH) set({ heightMm: clampHeightMm(mm) });
  };
  const preview = useMemo(() => {
    const zoom = Math.min(520 / (opts.widthMm * 3.78), 205 / (opts.heightMm * 3.78));
    return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#e2e8f0"><div style="zoom:${zoom.toFixed(3)};box-shadow:0 1px 4px rgba(0,0,0,.25)">${buildIdCardHTML(binder, opts, undefined, theme)}</div></body></html>`;
  }, [binder, opts, theme]);
  const num = 'w-14 rounded-md border border-slate-300 px-1.5 py-1 text-right';

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
      <iframe title="ID card preview" srcDoc={preview} className="w-full h-[230px] rounded-md border border-slate-200 bg-slate-100" />
      <div className="space-y-2">
        <Row label="Size">
          <Seg
            label="Size"
            value={sizeId}
            options={[...ID_CARD_SIZES.map((s) => [s.label, s.label] as [string, string]), ['custom', 'Custom']]}
            onChange={(v) => {
              const s = ID_CARD_SIZES.find((x) => x.label === v);
              if (s) {
                setCustom(false);
                set({ widthMm: s.w, heightMm: s.h });
              } else setCustom(true);
            }}
          />
          {sizeId === 'custom' && (
            <span className="flex items-center gap-1">
              <input type="number" min={3} max={20} step={0.1} value={wDraft ?? opts.widthMm / 10} onChange={(e) => typeSize('w', e.target.value)} onBlur={() => setWDraft(null)} className={num} aria-label="Width in cm (3 to 20)" />
              ×
              <input type="number" min={2} max={15} step={0.1} value={hDraft ?? opts.heightMm / 10} onChange={(e) => typeSize('h', e.target.value)} onBlur={() => setHDraft(null)} className={num} aria-label="Height in cm (2 to 15)" />
              cm
            </span>
          )}
        </Row>
        <Row label="Style">
          <Seg label="Style" value={opts.style} options={[['light', 'Light'], ['dark', 'Dark'], ['ink', 'Ink saver']]} onChange={(style) => set({ style })} />
        </Row>
        <Row label="Colours">
          <Seg label="Colours" value={opts.colours} options={[['class', 'My class colours'], ['bold', 'Bold'], ['grey', 'Greyscale']]} onChange={(colours) => set({ colours })} />
        </Row>
        <Row label="Text size">
          <Seg
            label="Text size"
            value={String(opts.textPct)}
            options={[['80', 'Small'], ['100', 'Normal'], ['120', 'Large']].map(([v, t]) => [v, t] as [string, string])}
            onChange={(v) => set({ textPct: Number(v) })}
          />
        </Row>
        <Row label="Show">
          {(
            [
              ['showTimes', 'Bell times'],
              ['showBreaks', 'Break & lunch rows'],
              ['showDuties', 'Duties & meetings'],
              ['showLabel', 'Corner label'],
            ] as const
          ).map(([k, t]) => (
            <label key={k} className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" className="accent-blue-700" checked={opts[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<IdCardOptions>)} />
              {t}
            </label>
          ))}
        </Row>
        {opts.showLabel && (
          <Row label="Label">
            <input value={opts.label.text} onChange={(e) => setLabel({ text: e.target.value })} maxLength={12} placeholder="e.g. initials" className="w-28 rounded-md border border-slate-300 px-2 py-1" aria-label="Corner label text" />
            <button type="button" className={`${seg(opts.label.bold)} rounded-md border border-slate-300`} aria-pressed={opts.label.bold} onClick={() => setLabel({ bold: !opts.label.bold })}>
              B
            </button>
            <button type="button" className={`${seg(opts.label.italic)} rounded-md border border-slate-300 italic`} aria-pressed={opts.label.italic} onClick={() => setLabel({ italic: !opts.label.italic })}>
              I
            </button>
            <Seg label="Label size" value={String(opts.label.sizePct)} options={[['75', 'S'], ['100', 'M'], ['140', 'L']]} onChange={(v) => setLabel({ sizePct: Number(v) })} />
            <Seg label="Label alignment" value={opts.label.align} options={[['left', '⇤'], ['center', '↔'], ['right', '⇥']]} onChange={(align) => setLabel({ align })} />
            <label className="flex items-center gap-1" title="Text colour">
              Text <input type="color" value={opts.label.color} onChange={(e) => setLabel({ color: e.target.value })} className="w-7 h-6 p-0 border-0 bg-transparent" />
            </label>
            <label className="flex items-center gap-1" title="Background (untick for none)">
              <input type="checkbox" className="accent-blue-700" checked={!!opts.label.bg} onChange={(e) => setLabel({ bg: e.target.checked ? '#dbeafe' : '' })} />
              Fill
              {opts.label.bg && <input type="color" value={opts.label.bg} onChange={(e) => setLabel({ bg: e.target.value })} className="w-7 h-6 p-0 border-0 bg-transparent" />}
            </label>
            <Seg label="Border" value={opts.label.border} options={[['none', 'No border'], ['thin', 'Thin'], ['thick', 'Thick']]} onChange={(border) => setLabel({ border })} />
            {opts.label.border !== 'none' && (
              <>
                <input type="color" value={opts.label.borderColor} onChange={(e) => setLabel({ borderColor: e.target.value })} className="w-7 h-6 p-0 border-0 bg-transparent" title="Border colour" />
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" className="accent-blue-700" checked={opts.label.rounded} onChange={(e) => setLabel({ rounded: e.target.checked })} />
                  Rounded
                </label>
              </>
            )}
          </Row>
        )}
        <Row label="Copies">
          <input type="number" min={1} max={10} value={opts.copies} onChange={(e) => set({ copies: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} className={num} aria-label="Copies" />
          <span className="text-slate-500">on A4 or US Letter (as picked above), with dashed cut lines on the card's edge. Settings are saved with this timetable when you print.</span>
        </Row>
      </div>
    </div>
  );
};
