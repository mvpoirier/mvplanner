// The period look for the timetable on screen (from the theme in use) and the binder's clock format.

import { useEffect } from 'react';
import { usePlannerStore } from '../store/usePlannerStore';
import { useActiveTheme } from '../themes/useTheme';
import { periodLookOf } from '../themes/engine';
import { installThemeFonts } from '../themes/fonts';
import { periodFontIds } from './render';
import { installPeriodCss } from './NowMarker';
import { isClockFormat, type ClockFormat, type PeriodLook } from './look';

export function useClockFormat(): ClockFormat {
  const f = usePlannerStore((s) => s.workspace.binders[s.workspace.activeBinderId]?.clockFormat);
  return isClockFormat(f) ? f : '24';
}

export function usePeriodLook(mondayIso?: string): { look: PeriodLook; clock: ClockFormat } {
  const theme = useActiveTheme(mondayIso);
  const look = periodLookOf(theme);
  const clock = useClockFormat();
  const needsFonts = periodFontIds(look).length > 0 || look.now.shape === 'digital' || look.now.shape === 'note';
  useEffect(() => {
    installPeriodCss();
    if (needsFonts) installThemeFonts();
  }, [needsFonts]);
  return { look, clock };
}
