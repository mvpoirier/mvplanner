import { describe, expect, it } from 'vitest';
import { createDemoBinder } from '../../presets/demoBinder';
import { buildIdCardHTML, buildIdCardSheetHTML, defaultIdCard, idCardOptions, inkStyle } from '../../services/exporters/idCard';

const binder = createDemoBinder('2026-09-14');

describe('ID card', () => {
  it('defaults to 7.5 × 4.5 cm, light style, class colours, no label box', () => {
    const d = defaultIdCard(binder);
    expect([d.widthMm, d.heightMm, d.style, d.colours, d.label.border]).toEqual([75, 45, 'light', 'class', 'none']);
  });

  it('merges saved options over defaults', () => {
    const o = idCardOptions({ ...binder, idCard: { ...defaultIdCard(binder), style: 'dark', label: { text: 'Hi' } as never } });
    expect(o.style).toBe('dark');
    expect(o.label.text).toBe('Hi');
    expect(o.label.border).toBe('none');
  });

  it('shows every cycle letter and the card size', () => {
    const html = buildIdCardHTML(binder, defaultIdCard(binder), '2026-09-14');
    expect(html).toContain('width:75mm;height:45mm');
    for (const l of ['A', 'B', 'C']) expect(html).toContain(`<div class="c hd">${l}</div>`);
  });

  it('escapes the label and rejects unsafe colours', () => {
    const o = defaultIdCard(binder);
    o.label = { ...o.label, text: '<b>x</b>', color: 'red;background:url(x)', border: 'thin' };
    const html = buildIdCardHTML(binder, o, '2026-09-14');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).not.toContain('url(x)');
  });

  it('hides the label when turned off or blank', () => {
    const o = { ...defaultIdCard(binder), showLabel: false };
    o.label = { ...o.label, text: 'ZZQ' };
    expect(buildIdCardHTML(binder, o, '2026-09-14')).not.toContain('ZZQ');
  });

  it('prints 1–10 copies on a sheet', () => {
    const count = (n: number) => (buildIdCardSheetHTML(binder, { ...defaultIdCard(binder), copies: n }).match(/class="cut"/g) ?? []).length;
    expect(count(3)).toBe(3);
    expect(count(40)).toBe(10);
    expect(count(0)).toBe(1);
  });
});

describe('ID card ink saver and sizes', () => {
  it('uses dark text and a darker border for pale colours and yellow', () => {
    for (const pale of ['#ffff00', '#d3eaf1', '#f3cccc', '#ebebeb']) {
      const st = inkStyle(pale);
      expect(st).toContain('color:#111111');
      expect(st).not.toContain(`0.35mm ${pale}`);
    }
    expect(inkStyle('#1d4ed8')).toContain('color:#1d4ed8');
  });

  it('keeps saved sizes inside 3–20 × 2–15 cm', () => {
    const o = idCardOptions({ ...binder, idCard: { ...defaultIdCard(binder), widthMm: 500, heightMm: -5 } });
    expect([o.widthMm, o.heightMm]).toEqual([200, 20]);
  });
});
