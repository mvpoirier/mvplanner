import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder } from '../../types/planner';
import { createDemoBinder } from '../../presets/demoBinder';
import { resolveSchedule } from '../cycleEngine';
import { nextCellPlan } from '../clearLessons';
import { applyPaste, copyLesson, moveLesson, planPaste } from '../lessonClipboard';
import { listValidCourseSlots, smartBumpForward } from '../smartBumpEngine';
import { compareClasses, copyAcross, likelyPartner } from '../twoClasses';

const A = 'PHY10';
const B = 'CHEM11';
const blank = (): AcademicYearBinder => ({ ...createDemoBinder('2026-12-08'), id: 'now', cellPlans: {}, events: [], exceptions: [], recurringRules: [], unplaced: [] });
const put = (b: AcademicYearBinder, key: string, text: string, more = {}): AcademicYearBinder => ({ ...b, cellPlans: { ...b.cellPlans, [key]: { text, ink: 'pencil', ...more } } });
const slots = (b: AcademicYearBinder, id: string) => listValidCourseSlots(b, id).map((s) => s.key);
const rows = (b: AcademicYearBinder, usable = (k: string[]) => k, since = '') => compareClasses(b, resolveSchedule(b), A, B, usable, since);
const a = slots(blank(), A);
const b2 = slots(blank(), B);
const course = (...texts: string[]) => texts.reduce((b, t, i) => put(b, a[i], t), blank());

describe('Same course, two classes', () => {
  it('copies missing lessons in order into empty lessons only', () => {
    const b = put(course('One', 'Two', 'Three'), b2[1], 'Trip');
    const r = rows(b);
    expect(r.map((x) => x.toKey)).toEqual([b2[0], b2[2], b2[3]]);
    const after = copyAcross(b, r);
    expect([0, 1, 2, 3].map((i) => after.cellPlans[b2[i]].text)).toEqual(['One', 'Trip', 'Two', 'Three']);
    expect(rows(after).every((x) => x.has && !x.has.changed)).toBe(true);
    expect(a.slice(0, 3).map((k) => after.cellPlans[k].text)).toEqual(['One', 'Two', 'Three']);
  });

  it('puts a missing lesson after the ones before it in the course', () => {
    const b = put(put(course('One', 'Two', 'Three'), b2[4], 'one'), b2[6], 'Three');
    const r = rows(b);
    expect(r[0].has?.key).toBe(b2[4]);
    expect(r[1].toKey).toBe(b2[5]);
    expect(r[2].has?.key).toBe(b2[6]);
  });

  it('knows a copy after it is reworded, bumped, dragged or in Not placed', () => {
    let b = course('One', 'Two');
    b = copyAcross(b, rows(b));
    b = put(b, b2[0], 'Quite different', { twin: b.cellPlans[b2[0]].twin });
    expect(rows(b)[0].has).toEqual({ key: b2[0], text: 'Quite different', changed: true });
    const [date, period] = b2[0].split('__');
    const bumped = { ...b, cellPlans: smartBumpForward(b, B, date, period).nextCellPlans };
    expect(rows(bumped).map((x) => x.has?.key)).toEqual([b2[1], b2[2]]);
    expect(rows(moveLesson(b, B, b2[0], b2[5]))[0].has?.key).toBe(b2[5]);
    const { [b2[0]]: gone, ...rest } = b.cellPlans;
    const waiting = { ...b, cellPlans: rest, unplaced: [{ id: 'u', courseId: B, plan: gone, wasKey: b2[0] }] };
    expect(rows(waiting)[0].has?.key).toBeNull();
  });

  it('two lessons bumped into one still count, but one Quiz does not stand for two', () => {
    const merged = put(course('One', 'Two'), b2[0], 'One\nTwo');
    expect(rows(merged).every((x) => x.has?.key === b2[0])).toBe(true);
    const quiz = put(course('Quiz', 'Quiz'), b2[0], 'Quiz');
    expect(rows(quiz).map((x) => !!x.has)).toEqual([true, false]);
  });

  it('forgets the link when a lesson is cleared or pasted over', () => {
    let b = course('One');
    b = copyAcross(b, rows(b));
    const plan = b.cellPlans[b2[0]];
    expect(nextCellPlan({ ...plan, text: '', unit: { id: 'u', lesson: 1 } })?.twin).toBeUndefined();
    b = put(b, a[1], 'Other');
    const sched = resolveSchedule(b);
    const at = (key: string) => {
      const week = sched.weeks.find((w) => w.days.some((d) => key.startsWith(d.iso)))!;
      return { week, day: week.days.find((d) => key.startsWith(d.iso))!, period: key.split('__')[1] };
    };
    const [s, t] = [at(a[1]), at(b2[0])];
    const clip = copyLesson(b, s.week, s.day, s.period)!;
    const over = applyPaste(b, planPaste(b, clip, t.week, t.day, t.period).writes, 'replace');
    expect(over.cellPlans[b2[0]].twin).toBeUndefined();
    expect(rows(over).map((x) => !!x.has)).toEqual([false, true]);
  });

  it('keeps a unit tag, skips lessons that are over, and says when there is no room', () => {
    const b = { ...put(course('One', 'Two'), b2[2], '', { unit: { id: 'u', lesson: 3 } }) };
    const r = rows(b, (k) => k.filter((x) => x === b2[2]));
    expect(r.map((x) => x.toKey)).toEqual([b2[2], null]);
    const after = copyAcross(b, r);
    expect(after.cellPlans[b2[2]]).toMatchObject({ text: 'One', unit: { id: 'u', lesson: 3 } });
    expect(Object.keys(after.cellPlans)).toHaveLength(3);
  });

  it('never writes over words typed after the list was made', () => {
    const b = course('One');
    const r = rows(b);
    expect(copyAcross(put(b, b2[0], 'Mine'), r).cellPlans[b2[0]].text).toBe('Mine');
  });

  it('lists from a date on, and guesses the partner class', () => {
    const b = course('One', 'Two', 'Three');
    expect(rows(b, (k) => k, a[2].split('__')[0]).map((x) => x.text)).toEqual(['Three']);
    const classes = Object.values(b.courses).filter((c) => c.category === 'class');
    expect(likelyPartner(b, classes, A, resolveSchedule(b))).toBe('PHY12');
    expect(likelyPartner(copyAcross(b, rows(b)), classes, A, resolveSchedule(b))).toBe(B);
  });
});
