// Small controls shared by the theme editor's sections.

import React from 'react';

export function Seg<T extends string>({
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

export const Row: React.FC<{ label: string; changed?: boolean; children: React.ReactNode }> = ({ label, changed, children }) => (
  <div className="th-row">
    <span>
      {label}
      {changed && <b className="th-changed">changed</b>}
    </span>
    {children}
  </div>
);

