import { describe, expect, it } from 'vitest';
import type { AcademicYearBinder } from '../../types/planner';
import { createDemoBinder } from '../../presets/demoBinder';
import { resolveSchedule, resolveSlot } from '../cycleEngine';
import { addTask } from '../tasks';
import { applyPaste, canMoveLesson, clipPlainText, copyDay, copyLesson, copyWeek, moveLesson, planPaste } from '../lessonClipboard';

const demo = (): AcademicYearBinder => createDemoBinder('2026-12-08');

function setup() {
  const b = demo();
  const sched = resolveSchedule(b);
  const week = sched.weeks.find((w) => w.mondayIso === '2026-12-07')!;
  const next = sched.weeks.find((w) => w.mondayIso === '2026-12-14')!;
  /** The lessons of one class in a week, in order, as cell keys. */
  const lessonsOf = (bb: AcademicYearBinder, w: typeof week, courseId: string) =>
    w.days.flatMap((d) => bb.periods.filter((p) => p.kind !== 'divider' && resolveSlot(bb, d, p).courseId === courseId).map((p) => `${d.iso}__${p.id}`));
  return { b, sched, week, next, lessonsOf };
}

describe('Copy, paste and move lessons', () => {
  it('copies one lesson: its words and ink, nothing when the lesson is empty', () => {
    const { b, week, lessonsOf } = setup();
    const [first] = lessonsOf(b, week, 'PHY10').filter((k) => b.cellPlans[k]?.text.trim());
    const [date, periodId] = first.split('__');
    const day = week.days.find((d) => d.iso === date)!;
    const clip = copyLesson(b, week, day, periodId)!;
    expect(clip.kind).toBe('lesson');
    expect(clip.items).toHaveLength(1);
    expect(clip.items[0]).toMatchObject({ text: b.cellPlans[first].text, courseId: 'PHY10', periodId });
    expect(clipPlainText(clip)).not.toContain('**');
    const { next } = setup();
    expect(copyLesson(b, next, next.days[0], periodId)).toBeNull();
  });

  it('pastes onto an empty lesson, and replaces or adds below on a written one', () => {
    const { b, week, next, lessonsOf } = setup();
    const written = lessonsOf(b, week, 'PHY10').filter((k) => b.cellPlans[k]?.text.trim());
    const [d0, p0] = written[0].split('__');
    const clip = copyLesson(b, week, week.days.find((d) => d.iso === d0)!, p0)!;

    // empty lesson next week
    const emptyKey = lessonsOf(b, next, 'PHY10')[0];
    const [ed, ep] = emptyKey.split('__');
    const plan = planPaste(b, clip, next, next.days.find((d) => d.iso === ed)!, ep);
    expect(plan).toEqual({ writes: [{ key: emptyKey, text: clip.items[0].text, ink: clip.items[0].ink, hasText: false }], skipped: 0 });
    expect(applyPaste(b, plan.writes, 'replace').cellPlans[emptyKey].text).toBe(clip.items[0].text);

    // a written lesson of another class: any lesson can take a single paste
    const otherKey = lessonsOf(b, week, 'SCI8').find((k) => b.cellPlans[k]?.text.trim())!;
    const [od, op] = otherKey.split('__');
    const onto = planPaste(b, clip, week, week.days.find((d) => d.iso === od)!, op);
    expect(onto.writes[0].hasText).toBe(true);
    const was = b.cellPlans[otherKey].text;
    expect(applyPaste(b, onto.writes, 'replace').cellPlans[otherKey].text).toBe(clip.items[0].text);
    expect(applyPaste(b, onto.writes, 'below').cellPlans[otherKey].text).toBe(`${was}\n${clip.items[0].text}`);
    // the original is untouched
    expect(b.cellPlans[otherKey].text).toBe(was);
  });

  it('keeps the unit tag and drops the sequence marker when a paste replaces the words', () => {
    const { b, week, lessonsOf } = setup();
    const [a, c] = lessonsOf(b, week, 'PHY10').filter((k) => b.cellPlans[k]?.text.trim());
    const bb: AcademicYearBinder = { ...b, cellPlans: { ...b.cellPlans, [c]: { ...b.cellPlans[c], unit: { id: 'u1', lesson: 2 }, seqFrom: a } } };
    const [d0, p0] = a.split('__');
    const clip = copyLesson(bb, week, week.days.find((d) => d.iso === d0)!, p0)!;
    const [d1, p1] = c.split('__');
    const out = applyPaste(bb, planPaste(bb, clip, week, week.days.find((d) => d.iso === d1)!, p1).writes, 'replace');
    expect(out.cellPlans[c].unit).toEqual({ id: 'u1', lesson: 2 });
    expect(out.cellPlans[c].seqFrom).toBeUndefined();
  });

  it('pastes a week class by class, in order, onto another week', () => {
    const { b, week, next, lessonsOf } = setup();
    const clip = copyWeek(b, week)!;
    expect(clip.kind).toBe('week');
    const plan = planPaste(b, clip, next, null, null);
    const classItems = clip.items.filter((i) => i.courseId);
    expect(plan.writes.length + plan.skipped).toBe(clip.items.length);
    expect(plan.writes.every((w) => w.key >= '2026-12-14' && w.key < '2026-12-19')).toBe(true);
    expect(plan.writes.every((w) => !w.hasText)).toBe(true);
    // the first written PHY10 lesson lands on next week's first PHY10 lesson
    const firstPhy = classItems.find((i) => i.courseId === 'PHY10')!;
    const target = lessonsOf(b, next, 'PHY10')[0];
    expect(plan.writes.find((w) => w.key === target)?.text).toBe(firstPhy.text);
    const out = applyPaste(b, plan.writes, 'replace');
    expect(Object.keys(out.cellPlans).length).toBe(Object.keys(b.cellPlans).length + plan.writes.length);
  });

  it('keeps a lesson in the same position of its class when an earlier lesson is empty', () => {
    const { b, week, next, lessonsOf } = setup();
    const keys = lessonsOf(b, week, 'PHY10');
    expect(keys.length).toBeGreaterThan(2);
    const plans = { ...b.cellPlans };
    delete plans[keys[0]];
    plans[keys[1]] = { text: 'SECOND', ink: 'default' } as never;
    const bb = { ...b, cellPlans: plans };
    const clip = copyWeek(bb, week)!;
    const plan = planPaste(bb, clip, next, null, null);
    // lands on the second PHY10 lesson of next week, not the first
    expect(plan.writes.find((w) => w.text === 'SECOND')?.key).toBe(lessonsOf(bb, next, 'PHY10')[1]);
  });

  it('pastes a day onto a day, skipping lessons whose class does not meet then', () => {
    const { b, week, next } = setup();
    const mon = week.days[0];
    const clip = copyDay(b, week, mon)!;
    expect(clip.items.length).toBeGreaterThan(0);
    for (const target of next.days) {
      const plan = planPaste(b, clip, next, target, null);
      expect(plan.writes.length + plan.skipped).toBe(clip.items.length);
      for (const w of plan.writes) {
        const [d, p] = w.key.split('__');
        expect(d).toBe(target.iso);
        const item = clip.items.find((i) => i.text === w.text)!;
        const slot = resolveSlot(b, target, b.periods.find((x) => x.id === p)!);
        expect(slot.courseId ?? null).toBe(item.courseId);
      }
    }
    // an archived timetable takes no paste
    expect(planPaste({ ...b, archived: true }, clip, next, next.days[0], null).writes).toEqual([]);
  });

  it('moves a lesson to an empty lesson of its class, or swaps two, and tasks follow', () => {
    const { b, week, next, lessonsOf } = setup();
    const [a, c] = lessonsOf(b, week, 'PHY10').filter((k) => b.cellPlans[k]?.text.trim());
    const empty = lessonsOf(b, next, 'PHY10')[0];
    const dayOf = (k: string) => [...week.days, ...next.days].find((d) => d.iso === k.split('__')[0])!;
    const ref = (k: string) => ({ day: dayOf(k), periodId: k.split('__')[1] });
    expect(canMoveLesson(b, ref(a), ref(empty))).toBe(true);
    expect(canMoveLesson(b, ref(a), ref(a))).toBe(false);
    expect(canMoveLesson(b, ref(empty), ref(a))).toBe(false); // nothing to drag
    const sci = lessonsOf(b, week, 'SCI8')[0];
    expect(canMoveLesson(b, ref(a), ref(sci))).toBe(false); // another class

    const moved = moveLesson(b, 'PHY10', a, empty);
    expect(moved.cellPlans[empty].text).toBe(b.cellPlans[a].text);
    expect(moved.cellPlans[a]).toBeUndefined();

    const swapped = moveLesson(b, 'PHY10', a, c);
    expect(swapped.cellPlans[c].text).toBe(b.cellPlans[a].text);
    expect(swapped.cellPlans[a].text).toBe(b.cellPlans[c].text);
  });

  it('a day paste keeps a written lesson when the target day has fewer slots of that class (v1.30.6)', () => {
    const { b, week, lessonsOf } = setup();
    // a class with two lessons on one day
    const day = week.days.find((d) => lessonsOf(b, { ...week, days: [d] }, 'SCI8').length >= 2)!;
    const [k1, k2] = lessonsOf(b, { ...week, days: [day] }, 'SCI8');
    const b2: AcademicYearBinder = { ...b, cellPlans: { ...b.cellPlans } };
    b2.cellPlans[k1] = { text: '', ink: 'pencil', updatedAt: '' };
    b2.cellPlans[k2] = { text: 'Second lesson only', ink: 'pencil', updatedAt: '' };
    const clip = copyDay(b2, week, day)!;
    const target = week.days.find((d) => lessonsOf(b2, { ...week, days: [d] }, 'SCI8').length === 1)!;
    const plan = planPaste(b2, clip, week, target, null);
    expect(plan.writes.some((w) => w.text === 'Second lesson only')).toBe(true);
  });

  it('a week paste onto fewer lessons keeps them in order (review 30)', () => {
    const { b, week, lessonsOf } = setup();
    const all = lessonsOf(b, week, 'SCI8');
    expect(all.length).toBeGreaterThanOrEqual(3);
    const b2: AcademicYearBinder = { ...b, cellPlans: { ...b.cellPlans } };
    all.forEach((k, i) => (b2.cellPlans[k] = { text: i === 0 ? '' : `Lesson ${i + 1}`, ink: 'pencil', updatedAt: '' }));
    const clip = copyWeek(b2, week)!;
    // The same week with one fewer lesson of the class: the first one is taken by an event
    const [date, periodId] = all[0].split('__');
    b2.events = [{ id: 'e', title: 'Trip', color: '#000000', repeat: 'once', start: date, end: date, rows: [periodId], mode: 'replace', createdAt: '' }];
    const plan = planPaste(b2, clip, week, null, null);
    const placed = plan.writes.filter((w) => all.includes(w.key));
    expect(placed.map((w) => w.text)).toEqual(all.slice(1).map((_, i) => `Lesson ${i + 2}`));
    expect(placed.map((w) => w.key)).toEqual(all.slice(1));
  });
});
