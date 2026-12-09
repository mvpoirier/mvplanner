import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMER, MIN, eventsBetween, formatClock, nextEvent, timerAt, timerEvents, totalMs } from '../testTimer';

describe('staged test timer', () => {
  const cfg = DEFAULT_TIMER; // 5 min reading, 60 min writing, warnings 30/15/5

  it('runs the stages one after another', () => {
    expect(totalMs(cfg)).toBe(65 * MIN);
    expect(timerAt(cfg, 2 * MIN)).toMatchObject({ stageIdx: 0, stageLeftMs: 3 * MIN, done: false });
    expect(timerAt(cfg, 10 * MIN)).toMatchObject({ stageIdx: 1, stageLeftMs: 55 * MIN });
    expect(timerAt(cfg, 65 * MIN).done).toBe(true);
  });

  it('chimes at each new stage, each warning and the end', () => {
    expect(timerEvents(cfg).map((e) => (e.kind === 'warning' ? `w${e.minutes}` : e.kind))).toEqual([
      'stage',
      'w30',
      'w15',
      'w5',
      'end',
    ]);
    expect(eventsBetween(cfg, 34 * MIN, 35 * MIN)).toEqual([{ kind: 'warning', minutes: 30, at: 35 * MIN }]);
    expect(eventsBetween(cfg, 35 * MIN, 36 * MIN)).toEqual([]);
    expect(nextEvent(cfg, 36 * MIN)).toMatchObject({ kind: 'warning', minutes: 15 });
  });

  it('skips warnings longer than the last stage', () => {
    const short = { ...cfg, stages: [{ label: 'Quiz', minutes: 10 }], warnings: [30, 5] };
    expect(timerEvents(short).map((e) => e.kind)).toEqual(['warning', 'end']);
  });

  it('formats the clock', () => {
    expect(formatClock(27 * MIN + 48_000)).toBe('27:48');
    expect(formatClock(65 * MIN)).toBe('1:05:00');
    expect(formatClock(400)).toBe('0:01');
  });
});

describe('v1.26.0 timer fixes (reviews 4 and 7)', () => {
  it('4.4 and 4.5: + 1 min never repeats a warning, and Skip stage announces at once, even while paused', async () => {
    const { useTimerStore } = await import('../../store/timerStore');
    const { announceDue } = await import('../../components/TimerTool');
    const toasts: string[] = [];
    const say = (m: string) => toasts.push(m);
    const s = useTimerStore.getState();
    s.setMuted(true);
    // 35:06 into the default Test timer: "30 min left" has just sounded
    useTimerStore.setState({ run: { cfg: structuredClone(DEFAULT_TIMER), bankedMs: 35.1 * MIN, resumedAt: null, checkedMs: 34 * MIN, done: false } });
    announceDue(say);
    expect(toasts).toEqual(['Test: 30 min left']);
    useTimerStore.getState().addMinute();
    useTimerStore.setState({ run: { ...useTimerStore.getState().run!, bankedMs: 36.2 * MIN } });
    announceDue(say);
    expect(toasts).toHaveLength(1);

    // Paused in Reading time: Skip stage says "Writing starts" now, not on Resume
    toasts.length = 0;
    useTimerStore.setState({ run: { cfg: structuredClone(DEFAULT_TIMER), bankedMs: 2 * MIN, resumedAt: null, checkedMs: 2 * MIN, done: false } });
    useTimerStore.getState().skipStage();
    announceDue(say);
    expect(toasts).toEqual(['Test: Writing starts']);
    useTimerStore.getState().resume();
    announceDue(say);
    expect(toasts).toHaveLength(1);
    useTimerStore.getState().reset();
  });
});
