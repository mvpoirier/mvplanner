// Cycle lengths and class colours offered by the Setup Wizard and Edit schedule.

export interface CyclePreset {
  label: string;
  letters: string[];
}

export const CYCLE_PRESETS: CyclePreset[] = [
  { label: '10-day (A–J)', letters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] },
  { label: '8-day (A–H)', letters: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] },
  { label: '6-day (Day 1–6)', letters: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'] },
  { label: '5-day (Mon–Fri)', letters: ['M', 'T', 'W', 'Th', 'F'] },
  { label: '5-day (A–E)', letters: ['A', 'B', 'C', 'D', 'E'] },
];

export const CLASS_SWATCHES = [
  '#d9d1e9',
  '#a4c1f4',
  '#f4cccc',
  '#d3ebf1',
  '#fce4cd',
  '#d9ead3',
  '#fff1cc',
  '#ffff00',
  '#e0e7ff',
  '#fae8ff',
];
