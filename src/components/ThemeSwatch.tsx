// A small live picture of a theme (for the Themes picker): a mini binder with a few lessons.

import React from 'react';
import { classVars, coverOf, resolveTheme } from '../themes/engine';
import { fontChoice } from '../themes/fonts';
import type { ThemeDef } from '../themes/types';

const SAMPLE = ['#a7c3f2', '#f3cccc', '#d3eaf1', '#d9d2e9', '#ffff00'];
// Which sample class sits in each cell (null = free period), 3 days × 3 periods.
const GRID: (number | null)[][] = [
  [0, 1, null],
  [2, null, 3],
  [3, 2, 1],
];

function cellStyle(t: ThemeDef, colorIdx: number | null): React.CSSProperties {
  if (colorIdx === null) return { background: t.colors.empty };
  const v = classVars(SAMPLE[colorIdx], t);
  const base: React.CSSProperties = { background: v['--cls-bg'] };
  switch (t.classStyle) {
    case 'bar':
      return { ...base, boxShadow: `inset 3px 0 0 ${v['--cls-accent']}` };
    case 'outline':
      return { ...base, boxShadow: `inset 0 0 0 1.5px ${v['--cls-accent']}` };
    case 'highlight':
      return { background: `linear-gradient(${v['--cls-base']} 0 0) 3px 4px / 60% 5px no-repeat, ${t.colors.paper}` };
    case 'tape':
      return {
        background: `repeating-linear-gradient(45deg, ${v['--cls-base']} 0 3px, transparent 3px 6px) 3px 3px / 65% 7px no-repeat, ${t.colors.paper}`,
      };
    case 'wash':
      return { background: `radial-gradient(ellipse at 50% 55%, ${v['--cls-wash']}, transparent 72%)` };
    case 'tint':
      return { ...base, boxShadow: `inset 0 3px 0 -1px ${v['--cls-accent']}` };
    default:
      return base;
  }
}

export const ThemeSwatch: React.FC<{ theme: ThemeDef; coverHex: string; height?: number }> = ({
  theme,
  coverHex,
  height = 84,
}) => {
  const t = resolveTheme(theme, new Date().toISOString().slice(0, 10));
  const c = t.colors;
  const cover = coverOf(t, coverHex);
  const head = fontChoice(t.fontHeading).family || 'inherit';
  const line = t.gridWeight === 'none' ? 'transparent' : c.grid;
  const lw = t.gridWeight === 'bold' ? 1.5 : 0.75;
  const radius = t.corners === 'rounded' ? 6 : 1;
  return (
    <div
      aria-hidden="true"
      style={{
        height,
        background: c.desk,
        padding: '6px 8px',
        display: 'flex',
        alignItems: 'stretch',
      }}
    >
      <div
        style={{
          flex: 1,
          background: cover,
          borderRadius: t.corners === 'rounded' ? 8 : 4,
          padding: 3,
          boxShadow: '0 3px 8px rgba(0,0,0,.25)',
          display: 'flex',
        }}
      >
        <div
          style={{
            flex: 1,
            background: c.paper,
            borderRadius: 2,
            padding: '4px 5px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div
            style={{
              height: 9,
              width: '55%',
              alignSelf: 'center',
              borderRadius: 99,
              background: t.flair === 'sunset' ? 'linear-gradient(90deg,#ff8a5b,#ff5e7e,#b35ce0)' : c.title,
              opacity: c.title === c.paper ? 0.25 : 1,
            }}
          />
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: '18% repeat(3, 1fr)',
              gridTemplateRows: '9px 5px 5px repeat(3, 1fr)',
              gap: lw,
              background: line,
              border: `${lw}px solid ${line}`,
              borderRadius: radius,
              overflow: 'hidden',
            }}
          >
            {['', 'Mon', 'Tue', 'Wed'].map((d, i) => (
              <div
                key={`h${i}`}
                style={{
                  background: t.flair === 'sunset' ? '#ff6f6f' : c.headTop,
                  color: c.headTopText,
                  fontFamily: head,
                  fontSize: 7,
                  fontWeight: 700,
                  lineHeight: '9px',
                  textAlign: 'center',
                  overflow: 'hidden',
                }}
              >
                {d}
              </div>
            ))}
            {[0, 1, 2, 3].map((i) => (
              <div key={`d${i}`} style={{ background: c.dateRow }} />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <div key={`y${i}`} style={{ background: c.dayRow }} />
            ))}
            {GRID.map((row, r) => [
              <div key={`l${r}`} style={{ background: c.label }} />,
              ...row.map((ci, k) => <div key={`c${r}${k}`} style={cellStyle(t, ci)} />),
            ])}
          </div>
        </div>
      </div>
    </div>
  );
};
