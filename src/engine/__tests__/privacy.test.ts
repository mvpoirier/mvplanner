import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIVACY_PREFS, getPrivacy, isPrivate, parsePrivacyPrefs, setMenuOpen, togglePrivate } from '../../store/privacy';

describe('privacy mode settings', () => {
  it('starts shown, with no idle timer, hiding only while menus are open', () => {
    expect(parsePrivacyPrefs(null)).toEqual({ hidden: false, autoMin: 0, onTools: true, startHidden: false });
    expect(DEFAULT_PRIVACY_PREFS.autoMin).toBe(0);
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

  it('hides while a menu is open and shows again when it closes', () => {
    expect(isPrivate()).toBe(false);
    setMenuOpen(true);
    expect(isPrivate()).toBe(true);
    expect(getPrivacy().forced).toBe(false);
    setMenuOpen(false);
    expect(isPrivate()).toBe(false);
  });

  it('H while a menu hides plans pins privacy on; H again turns it off', () => {
    setMenuOpen(true);
    togglePrivate();
    setMenuOpen(false);
    expect(isPrivate()).toBe(true);
    expect(getPrivacy().forced).toBe(true);
    togglePrivate();
    expect(isPrivate()).toBe(false);
  });
});
