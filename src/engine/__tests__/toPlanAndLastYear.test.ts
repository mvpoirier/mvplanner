import { describe, expect, it } from 'vitest';
import { parseCellKey, type AcademicYearBinder } from '../../types/planner';
import { createDemoBinder, DEMO_BINDER_ID } from '../../presets/demoBinder';
import { resolveSchedule } from '../cycleEngine';
import { listValidCourseSlots, smartBumpForward } from '../smartBumpEngine';
import { applyPaste, copyLesson, planPaste } from '../lessonClipboard';
import { lessonsToPlan } from '../toPlan';
import {
  applyBring, emptyLessons, isLastYear, keepLastYear, lastYearKeys, matchingClass, notOver, planBring, removeLastYear, sourceBinders, sourceLessons, suggestedStart,
} from '../lastYear';

const blank = (): AcademicYearBinder => ({ ...createDemoBinder('2026-12-08'), id: 'now', cellPlans: {}, events: [], exceptions: [], recurringRules: [], unplaced: [] });
const put = (b: AcademicYearBinder, key: string, text: string): AcademicYearBinder => ({ ...b, cellPlans: { ...b.cellPlans, [key]: { text, ink: 'pencil' } } });
const slots = (b: AcademicYearBinder, id = 'PHY10') => listValidCourseSlots(b, id).map((s) => s.key);

/** Last year's timetable: the same classes, a year (52 weeks) earlier, with n written PHY10 lessons. */
function lastYearOf(b: AcademicYearBinder, n: number): AcademicYearBinder {
  const back = (iso: string) => new Date(Date.parse(iso) - 364 * 864e5).toISOString().slice(0, 10);
  let src: AcademicYearBinder = { ...b, id: 'old', title: 'Last year', startDate: back(b.startDate), endDate: back(b.endDate), firstCycleDate: back(b.firstCycleDate), cellPlans: {} };
  slots(src).slice(0, n).forEach((k, i) => (src = put(src, k, `Old ${i + 1}`)));
  return src;
}

describe('To plan', () => {
  it('lists class lessons with no words, without duties, free periods or written lessons', () => {
    let b = blank();
    b = put(b, '2026-12-07__P1', 'Planned');
    const { lessons, until } = lessonsToPlan(b, resolveSchedule(b), '2026-12-07', 0, 5);
    expect(lessons.map((l) => l.key)).not.toContain('2026-12-07__P1');
    expect(lessons.filter((l) => l.date === '2026-12-07').map((l) => l.course.id)).toEqual(['SCI8', 'PHY12']);
    expect(lessons.some((l) => l.course.category === 'duty')).toBe(false);
    expect(until).toBe('2026-12-11');
  });

  it('leaves out lessons that are over today, but keeps the one happening now', () => {
    const b = blank();
    const at = (h: number, m: number) => lessonsToPlan(b, resolveSchedule(b), '2026-12-07', h * 60 + m, 1).lessons.map((l) => l.periodId);
    expect(at(8, 0)).toEqual(['P1', 'P2', 'P4']);
    expect(at(10, 5)).toEqual(['P2', 'P4']);
    expect(at(11, 0)).toEqual(['P2', 'P4']);
  });

  it('counts school days only, so a holiday does not empty the list, and skips cancelled lessons', () => {
    const b = blank();
    b.exceptions = [{ id: 'h', title: 'Holiday', start: '2026-12-08', end: '2026-12-18', behavior: 'pause_cycle' }];
    b.events = [{ id: 'e', title: 'Assembly', repeat: 'once', start: '2026-12-07', end: '2026-12-07', rows: ['P1'], mode: 'replace', color: '#000000', createdAt: '' }];
    const { lessons, until } = lessonsToPlan(b, resolveSchedule(b), '2026-12-07', 0, 2);
    expect(until! > '2026-12-18').toBe(true);
    expect(lessons.map((l) => l.key)).not.toContain('2026-12-07__P1');
    expect(lessons.every((l) => l.date === '2026-12-07' || l.date === until)).toBe(true);
  });

  it('does not use up a day on today once its lessons are over', () => {
    const b = blank();
    const until = (h: number) => lessonsToPlan(b, resolveSchedule(b), '2026-12-07', h * 60, 1).until;
    expect(until(8)).toBe('2026-12-07');
    expect(until(18)).toBe('2026-12-08');
  });

  it('says when no school days are left', () => {
    const b = blank();
    expect(lessonsToPlan(b, resolveSchedule(b), '2030-01-01', 0)).toEqual({ lessons: [], until: null });
  });
});

describe('Last year’s lessons', () => {
  const setup = (n = 5) => {
    const now = blank();
    const old = lastYearOf(now, n);
    return { now, old, lessons: sourceLessons(old, 'PHY10') };
  };
  const bring = (b: AcademicYearBinder, lessons: ReturnType<typeof sourceLessons>, first?: string) => {
    const empty = emptyLessons(b, resolveSchedule(b), 'PHY10');
    return applyBring(b, 'PHY10', planBring(lessons, 0, empty, first ?? empty[0]));
  };

  it('puts them in order into empty lessons only, never over your words', () => {
    const { now, lessons } = setup(3);
    const s = slots(now);
    const b = bring(put(now, s[1], 'Mine'), lessons);
    expect([0, 1, 2, 3].map((i) => b.cellPlans[s[i]].text)).toEqual(['Old 1', 'Mine', 'Old 2', 'Old 3']);
    expect(lastYearKeys(b)).toEqual([s[0], s[2], s[3]]);
  });

  it('never takes two different texts for the same one, and still reads marks from v1.38', () => {
    const { now } = setup(1);
    const [k] = slots(now);
    const marked = (text: string, lastYear: string) => ({ ...now, cellPlans: { [k]: { text, ink: 'pencil' as const, lastYear } } });
    const code = (text: string) => applyBring({ ...now, cellPlans: {} }, 'PHY10', [{ lesson: { key: k, text, ink: 'pencil' }, toKey: k }]).cellPlans[k].lastYear!;
    expect(isLastYear(marked('Test 2B', code('Test 2B')).cellPlans[k])).toBe(true);
    expect(isLastYear(marked('Test 3c', code('Test 2B')).cellPlans[k])).toBe(false);
    const old = code('Test 2B').split('-').slice(0, 2).join('-');
    expect(isLastYear(marked('Test 2B', old).cellPlans[k])).toBe(true);
  });

  it('leaves out lessons that are already over today', () => {
    const { now } = setup(1);
    const [first, second] = slots(now);
    const { date, periodId } = parseCellKey(first);
    const [h, m] = now.periods.find((p) => p.id === periodId)!.end!.split(':').map(Number);
    const end = h * 60 + m;
    expect(notOver(now, [first, second], date, end - 1)).toEqual([first, second]);
    expect(notOver(now, [first, second], date, end)).toEqual([second]);
    expect(notOver(now, [first, second], parseCellKey(second).date, 0)).toEqual([second]);
  });

  it('sends what does not fit to Not placed, still marked', () => {
    const { now, lessons } = setup(4);
    const s = slots(now);
    const b = bring(now, lessons, s[s.length - 2]);
    expect(lastYearKeys(b)).toHaveLength(2);
    expect(b.unplaced!.map((u) => u.plan.text)).toEqual(['Old 3', 'Old 4']);
    expect(removeLastYear(b).unplaced).toEqual([]);
    expect(keepLastYear(b).unplaced).toHaveLength(2);
  });

  it('editing a lesson makes it yours: Remove all leaves it alone', () => {
    const { now, lessons } = setup(3);
    let b = bring(now, lessons);
    const s = slots(now);
    b = { ...b, cellPlans: { ...b.cellPlans, [s[1]]: { ...b.cellPlans[s[1]], text: 'Old 2, new ending' } } };
    expect(isLastYear(b.cellPlans[s[1]])).toBe(false);
    const after = removeLastYear(b);
    expect(Object.keys(after.cellPlans)).toEqual([s[1]]);
  });

  it('keeps one, a few or all', () => {
    const { now, lessons } = setup(3);
    const b = bring(now, lessons);
    const s = slots(now);
    const one = keepLastYear(b, [s[0]]);
    expect(lastYearKeys(one)).toEqual([s[1], s[2]]);
    expect(removeLastYear(one).cellPlans).toEqual({ [s[0]]: expect.objectContaining({ text: 'Old 1' }) });
    expect(lastYearKeys(keepLastYear(b))).toEqual([]);
  });

  it('the mark moves with a bump, but not onto your own words', () => {
    const { now, lessons } = setup(2);
    const s = slots(now);
    const b = bring(now, lessons);
    const [d, p] = s[0].split('__');
    const moved = { ...b, cellPlans: smartBumpForward(b, 'PHY10', d, p, 'blank').nextCellPlans };
    expect(lastYearKeys(moved)).toEqual([s[1], s[2]]);
    // "Next lesson" joins two texts: the result is yours, so Remove all can't take your words
    const mine = put(b, s[1], 'Mine');
    const joined = { ...mine, cellPlans: smartBumpForward(mine, 'PHY10', d, p, 'next').nextCellPlans };
    expect(joined.cellPlans[s[1]].text).toBe('Old 1\nMine');
    expect(lastYearKeys(joined)).toEqual([]);
  });

  it('the mark is copied with a lesson, and goes when your words are pasted over it', () => {
    const { now, lessons } = setup(1);
    const s = slots(now);
    const b = bring(now, lessons);
    const sched = resolveSchedule(b);
    const at = (key: string) => {
      const [date, periodId] = key.split('__');
      const week = sched.weeks.find((w) => w.days.some((d) => d.iso === date))!;
      return { week, day: week.days.find((d) => d.iso === date)!, periodId };
    };
    const paste = (bb: AcademicYearBinder, fromKey: string, toKey: string, mode: 'replace' | 'below' = 'replace') => {
      const f = at(fromKey);
      const t = at(toKey);
      return applyPaste(bb, planPaste(bb, copyLesson(bb, f.week, f.day, f.periodId)!, t.week, t.day, t.periodId).writes, mode);
    };
    expect(lastYearKeys(paste(b, s[0], s[3]))).toEqual([s[0], s[3]]);
    const mine = put(b, s[4], 'Mine');
    expect(isLastYear(paste(mine, s[4], s[0]).cellPlans[s[0]])).toBe(false);
    expect(isLastYear(paste(mine, s[4], s[0], 'below').cellPlans[s[0]])).toBe(false);
  });

  it('finds last year first, leaves out the demo, and matches the class by its code', () => {
    const { now, old } = setup(2);
    const next = { ...old, id: 'next', startDate: '2027-08-01', title: 'Next' };
    const demo = { ...old, id: DEMO_BINDER_ID };
    const list = sourceBinders([now, demo, old, next], now, DEMO_BINDER_ID);
    expect(list[0].binder.id).toBe('old');
    expect(list.map((x) => x.binder.id)).not.toContain(DEMO_BINDER_ID);
    expect(list[0].classes.map((c) => [c.course.id, c.lessons.length])).toEqual([['PHY10', 2]]);
    const renamed = [{ ...now.courses.PHY10, id: 'x1' }];
    expect(matchingClass(renamed, now.courses.PHY10)?.id).toBe('x1');
    expect(matchingClass(renamed, now.courses.SCI8)).toBeUndefined();
  });

  it('starts with the first lesson at the start of the year, and the same date part-way through', () => {
    const { now, old } = setup(400);
    const lessons = sourceLessons(old, 'PHY10');
    const s = slots(now);
    expect(suggestedStart(lessons, old, now, s[0], true)).toBe(0);
    const at = suggestedStart(lessons, old, now, '2026-12-07__P1', false);
    expect(lessons[at].key >= '2025-12-07').toBe(true);
    expect(lessons[at - 1].key < '2025-12-07').toBe(true);
  });
});
