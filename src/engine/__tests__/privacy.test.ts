import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY_PREFS, parsePrivacyPrefs } from '../../store/privacy';

describe('privacy mode settings', () => {
  it('starts shown, auto-hiding after 2 minutes and when Tools opens', () => {
    expect(parsePrivacyPrefs(null)).toEqual({ hidden: false, autoMin: 2, onTools: true, startHidden: false });
    expect(DEFAULT_PRIVACY_PREFS.autoMin).toBe(2);
  });

  it('keeps saved choices and stays hidden after a reload', () => {
    const p = parsePrivacyPrefs(JSON.stringify({ hidden: true, autoMin: 5, onTools: false, startHidden: false }));
    expect(p).toEqual({ hidden: true, autoMin: 5, onTools: false, startHidden: false });
  });

  it('starts hidden when that setting is on', () => {
    expect(parsePrivacyPrefs(JSON.stringify({ hidden: false, startHidden: true })).hidden).toBe(true);
  });

  it('ignores unknown or broken values', () => {
    expect(parsePrivacyPrefs(JSON.stringify({ autoMin: 7, onTools: 'yes' }))).toEqual(DEFAULT_PRIVACY_PREFS);
    expect(parsePrivacyPrefs('{not json')).toEqual(DEFAULT_PRIVACY_PREFS);
  });
});
