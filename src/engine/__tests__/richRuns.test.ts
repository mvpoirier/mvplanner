import { describe, expect, it } from 'vitest';
import { enterEdit, listEdits, listPrefix, markupToRuns, nextListPrefix, replaceRange, runsText, runsToHtml, runsToMarkup, toggleRunStyle, wordAt } from '../richRuns';
import { parseInline, plainText } from '../richText';

describe('Phone editor: runs to markup', () => {
  it('writes plain text as it is, with line breaks', () => {
    expect(runsToMarkup([{ text: 'Forces lab' }, { text: '\n' }, { text: 'Bring rulers' }])).toBe('Forces lab\nBring rulers');
    expect(runsToMarkup([])).toBe('');
  });

  it('wraps bold, italic, strike and highlight, and joins neighbours styled the same', () => {
    expect(runsToMarkup([{ text: 'Type ' }, { text: '1', bold: true }, { text: '/3', bold: true }, { text: ' first' }])).toBe('Type **1/3** first');
    expect(runsToMarkup([{ text: 'a', italic: true }])).toBe('*a*');
    expect(runsToMarkup([{ text: 'gone', strike: true }, { text: ' ' }, { text: 'key', mark: true }])).toBe('~~gone~~ ==key==');
    expect(runsToMarkup([{ text: 'both', bold: true, mark: true }])).toBe('==**both**==');
  });

  it('keeps spaces outside the markers so the markup reads back', () => {
    const md = runsToMarkup([{ text: 'see ' }, { text: ' page 4 ', italic: true }, { text: 'now' }]);
    expect(md).toBe('see  *page 4* now');
    expect(parseInline(md).some((t) => t.kind === 'italic')).toBe(true);
    expect(runsToMarkup([{ text: '   ', bold: true }])).toBe('   ');
  });

  it('never lets styling cross a line break', () => {
    const md = runsToMarkup([{ text: 'one\ntwo', bold: true }]);
    expect(md).toBe('**one**\n**two**');
    expect(plainText(md)).toBe('one\ntwo');
  });

  it('writes links', () => {
    expect(runsToMarkup([{ text: 'slides', href: 'https://example.com/a' }])).toBe('[slides](https://example.com/a)');
    expect(runsToMarkup([{ text: 'slides', href: 'https://example.com/a', bold: true }])).toBe('**[slides](https://example.com/a)**');
  });

  it('reads back to the same words whatever the mix of styles', () => {
    const runs = [
      { text: 'Starter: ', bold: true },
      { text: 'recap ', bold: true, italic: true },
      { text: 'then ' },
      { text: 'quiz', mark: true, strike: true },
    ];
    expect(runsToMarkup(runs)).toBe('**Starter:** **_recap_** then ==~~quiz~~==');
    expect(plainText(runsToMarkup(runs))).toBe('Starter: recap then quiz');
  });

  it('knows list lines and what a list button should do', () => {
    expect(listPrefix('- milk')).toEqual({ prefix: '- ', rest: 'milk', number: null });
    expect(listPrefix('2. eggs')).toEqual({ prefix: '2. ', rest: 'eggs', number: 2 });
    expect(listPrefix('plain')).toBeNull();
    expect(nextListPrefix('milk', 'bullet', null)).toBe('- ');
    expect(nextListPrefix('- milk', 'bullet', null)).toBe('');
    expect(nextListPrefix('eggs', 'number', '2. bread')).toBe('3. ');
    expect(nextListPrefix('eggs', 'number', 'bread')).toBe('1. ');
    expect(nextListPrefix('1. eggs', 'number', null)).toBe('');
    expect(nextListPrefix('1. eggs', 'bullet', null)).toBe('- ');
  });

  it('reads stored markup into runs and writes the same markup back', () => {
    for (const md of [
      'Type **1/3** first',
      '*a* and ~~b~~ and ==c==',
      '- one\n- **two**\n\n3. three',
      'See [slides](https://example.com/a) now',
      '==**both**== plain',
      'ends with a new line\n',
      '',
    ]) {
      expect(runsToMarkup(markupToRuns(md))).toBe(md);
    }
    expect(runsText(markupToRuns('Type **1/3** first'))).toBe('Type 1/3 first');
  });

  it('shows runs as HTML with no markers, and a spare line break after a last empty line', () => {
    expect(runsToHtml(markupToRuns('a **b** ==c== <d>'))).toBe('a <b>b</b> <mark class="note-mark">c</mark> &lt;d&gt;');
    expect(runsToHtml(markupToRuns('a\n'))).toBe('a\n<br data-spare="1">');
  });

  it('turns a style on for a selection, and off when it is all on already', () => {
    const runs = markupToRuns('Forces lab today');
    const bold = toggleRunStyle(runs, 7, 10, 'bold');
    expect(runsToMarkup(bold)).toBe('Forces **lab** today');
    expect(runsToMarkup(toggleRunStyle(bold, 7, 10, 'bold'))).toBe('Forces lab today');
    expect(runsToMarkup(toggleRunStyle(bold, 0, 10, 'bold'))).toBe('**Forces lab** today');
    expect(runsToMarkup(toggleRunStyle(bold, 7, 10, 'mark'))).toBe('Forces ==**lab**== today');
    expect(runsToMarkup(toggleRunStyle(markupToRuns('a\nb'), 0, 3, 'italic'))).toBe('*a*\n*b*');
  });

  it('replaces a range with plain text and finds the word at the caret', () => {
    expect(runsToMarkup(replaceRange(markupToRuns('one **two** three'), 4, 7, 'TWO'))).toBe('one TWO three');
    expect(runsToMarkup(replaceRange(markupToRuns('ab'), 1, 1, '\n'))).toBe('a\nb');
    expect(wordAt('one two', 5)).toEqual([4, 7]);
    expect(wordAt('one  two', 4)).toBeNull();
  });

  it('continues a list on Enter and ends it on an empty item', () => {
    expect(enterEdit('- milk', 6, 6)).toEqual({ from: 6, to: 6, insert: '\n- ' });
    expect(enterEdit('2. eggs', 7, 7)).toEqual({ from: 7, to: 7, insert: '\n3. ' });
    expect(enterEdit('- milk\n- ', 9, 9)).toEqual({ from: 7, to: 9, insert: '' });
    expect(enterEdit('plain', 5, 5)).toEqual({ from: 5, to: 5, insert: '\n' });
  });

  it('adds list markers to every selected line', () => {
    const apply = (text: string, s: number, e: number, kind: 'bullet' | 'number') =>
      listEdits(text, s, e, kind).reduce((t, ed) => t.slice(0, ed.from) + ed.insert + t.slice(ed.to), text);
    expect(apply('milk\neggs', 0, 9, 'bullet')).toBe('- milk\n- eggs');
    expect(apply('milk\neggs', 0, 9, 'number')).toBe('1. milk\n2. eggs');
    expect(apply('- milk\neggs', 2, 2, 'bullet')).toBe('milk\neggs');
    expect(apply('1. milk\neggs', 9, 9, 'number')).toBe('1. milk\n2. eggs');
    expect(apply('', 0, 0, 'bullet')).toBe('- ');
  });
});
