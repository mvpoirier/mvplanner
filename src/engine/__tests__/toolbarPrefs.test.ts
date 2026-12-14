import { describe, expect, it } from 'vitest';
import { DEFAULT_TOOLBAR, TOOLBAR_MAX_CHOSEN, moveToolbarButton, parseToolbar, toggleToolbarButton, type ToolbarId } from '../../store/toolbarPrefs';

describe('Customise toolbar', () => {
  it('starts with eight buttons counting Settings', () => {
    expect(DEFAULT_TOOLBAR).toEqual(['privacy', 'tools', 'class', 'events', 'reminders', 'print', 'schedule']);
    expect(DEFAULT_TOOLBAR.length).toBe(TOOLBAR_MAX_CHOSEN);
    expect(parseToolbar(null)).toEqual(DEFAULT_TOOLBAR);
    expect(parseToolbar('not json')).toEqual(DEFAULT_TOOLBAR);
    expect(parseToolbar('{"a":1}')).toEqual(DEFAULT_TOOLBAR);
  });

  it('keeps a saved order, drops unknown or repeated buttons, and never goes past the most that fit', () => {
    expect(parseToolbar('["print","tools","nope","print",7]')).toEqual(['print', 'tools']);
    expect(parseToolbar('[]')).toEqual([]);
    const many = JSON.stringify(['privacy', 'tools', 'class', 'events', 'reminders', 'print', 'schedule', 'themes', 'timer']);
    expect(parseToolbar(many)).toHaveLength(TOOLBAR_MAX_CHOSEN);
  });

  it('ticks a button on at the end, off again, and refuses a ninth', () => {
    const five: ToolbarId[] = ['privacy', 'tools', 'events', 'print', 'class'];
    expect(toggleToolbarButton(five, 'timer')).toEqual([...five, 'timer']);
    expect(toggleToolbarButton(five, 'events')).toEqual(['privacy', 'tools', 'print', 'class']);
    expect(toggleToolbarButton(DEFAULT_TOOLBAR, 'timer')).toEqual(DEFAULT_TOOLBAR);
  });

  it('moves a button to a new place', () => {
    expect(moveToolbarButton(['privacy', 'tools', 'class'], 'class', 0)).toEqual(['class', 'privacy', 'tools']);
    expect(moveToolbarButton(['privacy', 'tools', 'class'], 'privacy', 9)).toEqual(['tools', 'class', 'privacy']);
    expect(moveToolbarButton(['privacy', 'tools'], 'timer', 0)).toEqual(['privacy', 'tools']);
  });

  it('offers the Tools tabs, today, ID cards, undo and redo as extra buttons', () => {
    const extra = ['seating', 'groups', 'classes', 'today', 'idcard', 'undo', 'redo'];
    expect(parseToolbar(JSON.stringify(['tools', ...extra]))).toEqual(['tools', ...extra]);
  });
});
