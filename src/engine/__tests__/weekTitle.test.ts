import { describe, expect, it } from 'vitest';
import { resolveSchedule, formatWeekCompact } from '../cycleEngine';
import { titleCss } from '../../components/BinderTitle';
import { DEFAULT_TITLE_LOOK } from '../../types/planner';
import { createInitialWorkspace } from '../../presets/demoBinder';

describe('Week heading and title colours', () => {
  it('formats the week as "Week n/total"', () => {
    const ws = createInitialWorkspace();
    const binder = ws.binders[ws.activeBinderId];
    const sched = resolveSchedule(binder);
    const wk = sched.weeks.find((w) => w.isTeachingWeek)!;
    expect(formatWeekCompact(wk)).toMatch(/^Week \d+\/\d+$/);
  });

  it('keeps title text readable on light and dark colours', () => {
    const dark = titleCss({ ...DEFAULT_TITLE_LOOK, color: '#1d3f7a' }, '#1d3f7a', 'NIST');
    const light = titleCss({ ...DEFAULT_TITLE_LOOK, color: '#fde68a' }, '#1d3f7a', 'NIST');
    expect(dark.color).toBe('#ffffff');
    expect(light.color).toBe('#1f2937');
  });

  it('follows the cover colour by default', () => {
    const css = titleCss({ ...DEFAULT_TITLE_LOOK, style: 'tape' }, '#5f1a2b', 'NIST');
    expect(css.background).toBe('#5f1a2b');
  });
});
