// The timetable's name at the top of the left page. Click it for the title menu:
// rename, and choose its style (label tape, rounded banner, plain text, embossed),
// colour, font, size, bold, caps and alignment. The look is saved with the workspace.

import React, { useEffect, useRef, useState } from 'react';
import { AlignCenter, AlignLeft } from 'lucide-react';
import { useModal } from '../hooks/useModal';
import { usePlannerStore } from '../store/usePlannerStore';
import { useActiveTheme } from '../themes/useTheme';
import { isPlainDefault } from '../themes/engine';
import {
  DEFAULT_TITLE_LOOK,
  type BinderCoverTheme,
  type TitleFont,
  type TitleLook,
  type TitleLookStyle,
} from '../types/planner';

export const COVER_HEX: Record<BinderCoverTheme, string> = {
  'nist-blue': '#1d3f7a',
  charcoal: '#2b3039',
  forest: '#1c4a3a',
  burgundy: '#5f1a2b',
  linen: '#7f6f59',
};

const SWATCHES: { id: string; name: string; hex?: string }[] = [
  { id: 'cover', name: 'Match the cover' },
  { id: '#2b3039', name: 'Charcoal', hex: '#2b3039' },
  { id: '#1c4a3a', name: 'Forest', hex: '#1c4a3a' },
  { id: '#5f1a2b', name: 'Burgundy', hex: '#5f1a2b' },
  { id: '#7f6f59', name: 'Linen', hex: '#7f6f59' },
  { id: '#fde68a', name: 'Butter yellow', hex: '#fde68a' },
];

const STYLES: { id: TitleLookStyle; label: string }[] = [
  { id: 'tape', label: 'Tape' },
  { id: 'banner', label: 'Banner' },
  { id: 'plain', label: 'Plain' },
  { id: 'emboss', label: 'Emboss' },
];

// System fonts only, so the title looks the same offline and in the Mac app.
const FONTS: Record<TitleFont, { label: string; family: string; scale: number }> = {
  sans: { label: 'Sans', family: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif', scale: 1 },
  rounded: { label: 'Round', family: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", Nunito, system-ui, sans-serif', scale: 1 },
  serif: { label: 'Serif', family: 'ui-serif, Georgia, "Times New Roman", serif', scale: 1.05 },
  hand: { label: 'Hand', family: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive', scale: 1.2 },
  type: { label: 'Type', family: '"American Typewriter", "Courier New", ui-monospace, monospace', scale: 1 },
};

const SIZE_PX = { S: 12, M: 15, L: 19 } as const;

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Inline style for the title in a given look (exported for the tests). */
export function titleCss(look: TitleLook, coverHex: string, title: string): React.CSSProperties {
  const raw = look.color === 'cover' ? coverHex : look.color;
  // Linen is a touch too light for white or Linen-coloured lettering: use a deeper shade for the title
  const hex = raw.toLowerCase() === '#7f6f59' ? '#655744' : raw;
  const light = luminance(hex) > 0.35;
  const ink = light ? '#1f2937' : '#ffffff';
  const font = FONTS[look.font] ?? FONTS.sans;
  const chars = Math.max(6, title.length);
  const fontSize =
    look.size === 'fit'
      ? `clamp(12px, calc(100cqw / ${(chars * 0.6).toFixed(1)}), ${Math.round(22 * font.scale)}px)`
      : `${Math.round(SIZE_PX[look.size] * font.scale)}px`;
  const base: React.CSSProperties = {
    fontFamily: font.family,
    fontSize,
    fontWeight: look.bold ? 800 : 500,
    textTransform: look.caps ? 'uppercase' : 'none',
    letterSpacing: look.caps ? '0.08em' : '0',
    justifyContent: look.align === 'left' ? 'flex-start' : 'center',
    textAlign: look.align,
  };
  switch (look.style) {
    case 'tape':
      return { ...base, background: hex, color: ink, justifyContent: undefined };
    case 'plain':
      return { ...base, color: light ? '#1f2937' : hex };
    case 'emboss':
      return {
        ...base,
        background: `color-mix(in srgb, ${hex} 12%, #f3f4f6)`,
        color: light ? '#1f2937' : hex,
      };
    default:
      return {
        ...base,
        background: `linear-gradient(180deg, color-mix(in srgb, ${hex} 80%, #fff), ${hex} 55%, color-mix(in srgb, ${hex} 88%, #000))`,
        color: ink,
      };
  }
}

export const BinderTitle: React.FC<{ title: string; readOnly?: boolean; isDemo?: boolean; mondayIso?: string }> = ({
  title,
  readOnly,
  isDemo,
  mondayIso,
}) => {
  // A theme other than plain Default colours a "Match cover" title with the theme's title colour,
  // and the Clean (sans) font follows the theme's heading font.
  const theme = useActiveTheme(mondayIso);
  const themed = !isPlainDefault(theme);
  const updateActiveBinder = usePlannerStore((s) => s.updateActiveBinder);
  const look = usePlannerStore((s) => s.workspace.uiPreferences.titleLook ?? DEFAULT_TITLE_LOOK);
  const cover = usePlannerStore((s) => s.workspace.uiPreferences.coverTheme);
  const setTitleLook = usePlannerStore((s) => s.setTitleLook);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(title);
  const ref = useRef<HTMLDivElement>(null);
  const chosenHex = COVER_HEX[cover] ?? COVER_HEX['nist-blue'];
  const coverHex = themed ? theme.colors.title : chosenHex;

  const commit = () => {
    const t = draft.trim();
    if (t && t !== title) updateActiveBinder((b) => ({ ...b, title: t }));
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        commit();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  });

  // Tab stays in the menu (Esc is handled by the menu itself)
  const menuRef = useModal(open, () => setOpen(false), { escape: false });

  const chip = (on: boolean) =>
    `title-menu-chip ${on ? 'on' : ''}`;

  if (look.hidden) return <div className="binder-title" aria-hidden="true" />;

  return (
    <div className={`binder-title title-look-${look.style}`} ref={ref}>
      <button
        type="button"
        className={`binder-title-btn${themed && look.font === 'sans' ? ' th-font' : ''}`}
        style={titleCss(look, coverHex, title)}
        onClick={() => {
          if (readOnly) return;
          setDraft(title);
          setOpen((o) => !o);
        }}
        title={readOnly ? title : 'Title: rename and style'}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="binder-title-text">{title}</span>
      </button>
      {isDemo && <span className="title-demo-tag">DEMO</span>}

      {open && (
        <div
          ref={menuRef}
          className="title-menu"
          role="dialog"
          aria-label="Title"
          onKeyDown={(e) => {
            e.stopPropagation(); // keep ← → T shortcuts out of the menu
            if (e.key === 'Escape') {
              setDraft(title);
              setOpen(false);
            }
          }}
        >
          <label className="flex items-center justify-between font-semibold text-slate-800 cursor-pointer">
            Show title
            <input
              type="checkbox"
              role="switch"
              checked={!look.hidden}
              onChange={(e) => {
                setTitleLook({ hidden: !e.target.checked });
                setOpen(false);
              }}
              className="accent-green-600 w-4 h-4"
            />
          </label>
          <label className="title-menu-label" htmlFor="binder-title-input">Title</label>
          <input
            id="binder-title-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commit();
                setOpen(false);
              }
            }}
            className="title-menu-input"
          />

          <div className="title-menu-label">Style</div>
          <div className="title-menu-row grid grid-cols-4 gap-1">
            {STYLES.map((s) => (
              <button key={s.id} type="button" className={chip(look.style === s.id)} onClick={() => setTitleLook({ style: s.id })}>
                {s.label}
              </button>
            ))}
          </div>

          <div className="title-menu-label">Colour</div>
          <div className="title-menu-row flex items-center gap-1.5">
            {SWATCHES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.name}
                title={s.name}
                onClick={() => setTitleLook({ color: s.id })}
                className={`title-swatch ${look.color === s.id ? 'on' : ''}`}
                style={{ background: s.hex ?? coverHex }}
              />
            ))}
            <input
              type="color"
              aria-label="Any colour"
              title="Any colour"
              value={look.color === 'cover' ? coverHex : look.color}
              onChange={(e) => setTitleLook({ color: e.target.value })}
              className="w-7 h-7 p-0 border-0 bg-transparent cursor-pointer"
            />
          </div>

          <div className="title-menu-label">Font</div>
          <div className="title-menu-row grid grid-cols-5 gap-1">
            {(Object.keys(FONTS) as TitleFont[]).map((f) => (
              <button
                key={f}
                type="button"
                className={chip(look.font === f)}
                style={{ fontFamily: FONTS[f].family }}
                onClick={() => setTitleLook({ font: f })}
              >
                {FONTS[f].label}
              </button>
            ))}
          </div>

          <div className="flex gap-4">
            <div>
              <div className="title-menu-label">Size</div>
              <div className="flex gap-1">
                {(['S', 'M', 'L', 'fit'] as const).map((z) => (
                  <button key={z} type="button" className={chip(look.size === z)} onClick={() => setTitleLook({ size: z })}>
                    {z === 'fit' ? 'Fit' : z}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="title-menu-label">Format</div>
              <div className="flex gap-1">
                <button type="button" aria-label="Bold" aria-pressed={look.bold} className={`${chip(look.bold)} font-extrabold`} onClick={() => setTitleLook({ bold: !look.bold })}>
                  B
                </button>
                <button type="button" aria-label="All caps" aria-pressed={look.caps} className={chip(look.caps)} onClick={() => setTitleLook({ caps: !look.caps })}>
                  AA
                </button>
                <button type="button" aria-label="Align left" aria-pressed={look.align === 'left'} className={chip(look.align === 'left')} onClick={() => setTitleLook({ align: 'left' })}>
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" aria-label="Align centre" aria-pressed={look.align === 'center'} className={chip(look.align === 'center')} onClick={() => setTitleLook({ align: 'center' })}>
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
