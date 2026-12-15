// Copy, paste and move lessons (v1.29.0): the copied lessons, the actions behind the right-click
// menu and ⌘C / ⌘V, and the "This lesson already has a plan" prompt.
// The copied lessons live in memory only: they are not saved or synced.

import React from 'react';
import { create } from 'zustand';
import { usePlannerStore } from '../store/usePlannerStore';
import { resolveSchedule, type ResolvedDay, type ResolvedWeek } from '../engine/cycleEngine';
import {
  applyPaste,
  canMoveLesson,
  clipPlainText,
  copyDay,
  copyLesson,
  copyWeek,
  moveLesson,
  planPaste,
  type LessonClip,
  type PasteMode,
  type PasteWrite,
} from '../engine/lessonClipboard';
import { plainText } from '../engine/richText';
import { resolveSlot } from '../engine/cycleEngine';
import { cellKey, type AcademicYearBinder } from '../types/planner';
import { modKey } from '../platform/keys';
import { useModal } from '../hooks/useModal';

interface PendingPaste {
  writes: PasteWrite[];
  skipped: number;
  clip: LessonClip;
  /** How many of the target lessons already have words. */
  filled: number;
}

interface ClipState {
  clip: LessonClip | null;
  /** What we put on the system clipboard for it; a different text there means a newer copy elsewhere. */
  plain: string;
  /** False when the system clipboard refused our copy, so whatever is there is not a newer copy. */
  synced: boolean;
  pending: PendingPaste | null;
}

export const useLessonClip = create<ClipState>(() => ({ clip: null, plain: '', synced: true, pending: null }));

interface Ctx {
  binder: AcademicYearBinder;
  week: ResolvedWeek;
  day: ResolvedDay | null;
}

/** The open timetable and the week (and day) a date belongs to; the page's week when no date is given. */
function ctxFor(date?: string): Ctx | null {
  const st = usePlannerStore.getState();
  const binder = st.workspace.binders[st.workspace.activeBinderId];
  if (!binder) return null;
  const schedule = resolveSchedule(binder);
  const week = date
    ? schedule.weeks.find((w) => w.days.some((d) => d.iso === date))
    : schedule.weeks[Math.min(Math.max(0, st.weekIndex), schedule.weeks.length - 1)];
  if (!week) return null;
  return { binder, week, day: date ? week.days.find((d) => d.iso === date) ?? null : null };
}

const toast = (msg: string) => usePlannerStore.getState().showToast(touch() ? msg.replace(/right-click/gi, (m) => (m[0] === 'R' ? 'Hold' : 'hold')) : msg);
/** The undo key hint, only where there is a keyboard. */
const undoHint = (): string => (touch() ? '' : ` ${modKey()}Z to undo.`);
/** A phone or tablet: there is no right-click, you hold a lesson instead. */
const touch = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function remember(clip: LessonClip | null, emptyMsg: string, doneMsg: (c: LessonClip) => string): void {
  if (!clip) return toast(emptyMsg);
  const plain = clipPlainText(clip);
  useLessonClip.setState({ clip, plain, synced: true });
  // Also on the system clipboard, so it pastes into an email or a document. If that is refused, our own copy still wins on paste.
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(plain).catch(() => useLessonClip.setState({ synced: false }));
  else useLessonClip.setState({ synced: false });
  toast(doneMsg(clip));
}

export function copyCell(date: string, periodId: string): void {
  const c = ctxFor(date);
  if (!c?.day) return;
  remember(copyLesson(c.binder, c.week, c.day, periodId), 'Nothing to copy: this lesson is empty.', () => (touch() ? 'Lesson copied. Hold another lesson and choose Paste.' : `Lesson copied. Right-click another lesson and choose Paste, or press ${modKey()}V.`));
}

export function copyDayOf(date: string): void {
  const c = ctxFor(date);
  if (!c?.day) return;
  remember(copyDay(c.binder, c.week, c.day), 'Nothing to copy: no lessons are written on this day.', (clip) => `${clip.label}: ${count(clip.items.length, 'lesson')} copied. Right-click a lesson on another day and choose Paste day here.`);
}

export function copyWeekOf(date?: string): void {
  const c = ctxFor(date);
  if (!c) return;
  remember(copyWeek(c.binder, c.week), 'Nothing to copy: no lessons are written this week.', (clip) => `This week: ${count(clip.items.length, 'lesson')} copied. Turn to another week, right-click a lesson and choose Paste week here.`);
}

function finish(writes: PasteWrite[], skipped: number, mode: PasteMode): void {
  usePlannerStore.getState().updateActiveBinder((b) => applyPaste(b, writes, mode));
  const left = skipped ? ` ${count(skipped, 'lesson')} had no matching class there.` : '';
  toast(`${writes.length === 1 ? 'Lesson pasted.' : `${writes.length} lessons pasted.`}${left}${undoHint()}`);
}

/**
 * Paste onto a lesson (a single copied lesson), its day (a copied day) or its week (a copied week).
 * `outside` is text from the system clipboard that isn't our own copy: it pastes as one lesson.
 */
export function pasteAt(date: string, periodId: string, outside?: string): void {
  const c = ctxFor(date);
  if (!c?.day) return;
  if (c.binder.archived) return toast('This timetable is archived, so it can’t be changed.');
  const { clip: own, plain, synced } = useLessonClip.getState();
  const text = outside?.replace(/\r\n?/g, '\n').trim();
  const clip: LessonClip | null =
    text && text !== plain.trim() && (synced || !own)
      ? { kind: 'lesson', label: 'the clipboard', items: [{ text, ink: 'pencil', courseId: null, periodId, dayIndex: 0 }] }
      : own;
  if (!clip) return toast(touch() ? 'Nothing to paste yet. Hold a lesson and choose Copy.' : `Nothing to paste yet. Right-click a lesson and choose Copy, or press ${modKey()}C.`);
  const plan = planPaste(c.binder, clip, c.week, c.day, periodId);
  if (!plan.writes.length) {
    return toast(
      clip.kind === 'lesson'
        ? 'A lesson can’t be pasted here.'
        : clip.kind === 'day'
          ? 'None of the copied classes meet on this day.'
          : 'None of the copied classes meet this week.',
    );
  }
  const filled = plan.writes.filter((w) => w.hasText).length;
  if (filled) useLessonClip.setState({ pending: { ...plan, clip, filled } });
  else finish(plan.writes, plan.skipped, 'replace');
}

/** Drag and drop: can the lesson at `from` be dropped on `to`? */
export function canDropLesson(from: { date: string; periodId: string }, to: { date: string; periodId: string }): boolean {
  const c = ctxFor(to.date);
  const fromDay = c?.week.days.find((d) => d.iso === from.date);
  if (!c?.day || !fromDay) return false;
  return canMoveLesson(c.binder, { day: fromDay, periodId: from.periodId }, { day: c.day, periodId: to.periodId });
}

export function dropLesson(from: { date: string; periodId: string }, to: { date: string; periodId: string }): void {
  if (!canDropLesson(from, to)) return;
  const c = ctxFor(to.date)!;
  const period = c.binder.periods.find((p) => p.id === to.periodId)!;
  const slot = resolveSlot(c.binder, c.day!, period);
  if (!slot.courseId) return;
  const fromKey = cellKey(from.date, from.periodId);
  const toKey = cellKey(to.date, to.periodId);
  const there = c.binder.cellPlans[toKey];
  const swapped = !!there && (plainText(there.text).trim() !== '' || !!there.unit);
  usePlannerStore.getState().updateActiveBinder((b) => moveLesson(b, slot.courseId!, fromKey, toKey));
  usePlannerStore.getState().setSelectedCell({ date: to.date, periodId: to.periodId });
  const code = slot.course?.code ?? 'Lesson';
  toast(`${swapped ? `The two ${code} lessons swapped places.` : `${code} lesson moved to ${c.day!.dow} ${c.day!.shortDate}.`}${undoHint()}`);
}

/** "This lesson already has a plan": Add below, Replace or Cancel. Render once, in App. */
export const PastePrompt: React.FC = () => {
  const pending = useLessonClip((s) => s.pending);
  const close = () => useLessonClip.setState({ pending: null });
  const ref = useModal<HTMLDivElement>(!!pending, close);
  if (!pending) return null;
  const { writes, skipped, clip, filled } = pending;
  const many = writes.length > 1;
  const first = plainText(clip.items[0]?.text ?? '').trim().split('\n')[0] ?? '';
  const sample = first.length > 34 ? `${first.slice(0, 32)}…` : first;
  const go = (mode: PasteMode) => {
    close();
    finish(writes, skipped, mode);
  };
  return (
    <div className="fixed inset-0 z-[72] bg-black/25 flex items-center justify-center p-4" onMouseDown={close}>
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="paste-prompt-title"
        className="w-full max-w-[340px] p-4 rounded-2xl bg-white border border-slate-200 shadow-2xl text-[13px] text-slate-900 flex flex-col gap-2"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div id="paste-prompt-title" className="font-extrabold text-[14px]">
          {many ? `${filled} of these ${writes.length} lessons already ${filled === 1 ? 'has' : 'have'} a plan` : 'This lesson already has a plan'}
        </div>
        <div className="text-slate-600 text-[12.5px] leading-snug">
          {many ? `Paste the ${count(writes.length, 'lesson')} from ${clip.label}?` : `Paste “${sample}” from ${clip.label}?`}
        </div>
        <div className="flex gap-1.5 mt-1">
          <button type="button" autoFocus onClick={() => go('below')} className="flex-1 h-9 rounded-lg bg-blue-900 text-white font-bold hover:bg-blue-800 cursor-pointer">
            Add below
          </button>
          <button type="button" onClick={() => go('replace')} className="flex-1 h-9 rounded-lg border border-slate-300 bg-white font-bold hover:bg-slate-50 cursor-pointer">
            Replace
          </button>
          <button type="button" onClick={close} className="h-9 px-3 rounded-lg text-slate-600 font-semibold hover:bg-slate-100 cursor-pointer">
            Cancel
          </button>
        </div>
        <div className="text-slate-500 text-[11.5px]">
          {many ? 'Empty lessons are simply filled in. ' : ''}Undo brings the old plan{many ? 's' : ''} back.
        </div>
      </div>
    </div>
  );
};
