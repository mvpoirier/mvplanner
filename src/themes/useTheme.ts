// The theme in use (or being previewed), and putting it on the page.

import { useEffect, useMemo } from 'react';
import { usePlannerStore } from '../store/usePlannerStore';
import { COVER_HEX } from '../components/BinderTitle';
import { findTheme, isPlainDefault, resolveTheme, themeAttrs, themeVars } from './engine';
import { installThemeFonts } from './fonts';
import { SEASON_ICON, seasonOf } from './builtins';
import type { ThemeDef } from './types';

/** The theme for the open timetable (the preview while choosing or editing one). */
export function useActiveTheme(mondayIso?: string): ThemeDef {
  const preview = usePlannerStore((s) => s.themePreview);
  const themeId = usePlannerStore((s) => s.workspace.binders[s.workspace.activeBinderId]?.themeId);
  const custom = usePlannerStore((s) => s.workspace.customThemes);
  return useMemo(() => resolveTheme(preview ?? findTheme(themeId, custom), mondayIso), [preview, themeId, custom, mondayIso]);
}

/** The cover colour picked in ☰ → Look, as hex. */
export function useChosenCoverHex(): string {
  const cover = usePlannerStore((s) => s.workspace.uiPreferences.coverTheme);
  return COVER_HEX[cover] ?? COVER_HEX['nist-blue'];
}

let applied: string[] = [];

/** Sets the theme's variables and switches on <html>. The original Default sets nothing. */
export function applyThemeToDocument(theme: ThemeDef, coverHex: string, mondayIso?: string): void {
  const root = document.documentElement;
  for (const name of applied) {
    if (name.startsWith('--')) root.style.removeProperty(name);
    else root.removeAttribute(name);
  }
  applied = [];
  if (isPlainDefault(theme)) return;
  installThemeFonts();
  const attrs = themeAttrs(theme);
  for (const [k, v] of Object.entries(attrs)) {
    root.setAttribute(k, v);
    applied.push(k);
  }
  if (theme.flair === 'seasons' && mondayIso) {
    root.setAttribute('data-th-season', seasonOf(mondayIso));
    applied.push('data-th-season');
  }
  for (const [k, v] of Object.entries(themeVars(theme, coverHex))) {
    root.style.setProperty(k, v);
    applied.push(k);
  }
}

export function seasonIcon(mondayIso: string): string {
  return SEASON_ICON[seasonOf(mondayIso)];
}

/** Keeps <html> in step with the theme for the week on screen. */
export function useApplyTheme(mondayIso: string | undefined): ThemeDef {
  const theme = useActiveTheme(mondayIso);
  const coverHex = useChosenCoverHex();
  useEffect(() => {
    applyThemeToDocument(theme, coverHex, mondayIso);
  }, [theme, coverHex, mondayIso]);
  return theme;
}
