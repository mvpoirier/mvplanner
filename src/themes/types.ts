// Timetable themes: how the binder looks. A theme changes colours, fonts and shapes only;
// lessons, notes, class colours and settings never change.

import type { PeriodLook } from '../periods/look';

/** Every colour a theme sets. Hex colours only (#rrggbb), so imported themes can't inject CSS. */
export interface ThemeColors {
  /** Behind the binder. */
  desk: string;
  /** Binder cover. Missing = follow the cover colour chosen in ☰ → Look. */
  cover?: string;
  paper: string;
  /** Main text on the paper. */
  text: string;
  /** Day names row (Mon, Tue…). */
  headTop: string;
  headTopText: string;
  /** Date row. */
  dateRow: string;
  dateRowText: string;
  /** Cycle-day row (A, B…). */
  dayRow: string;
  dayRowText: string;
  /** Period labels (P1, P2…) and times. */
  label: string;
  labelText: string;
  /** Break and lunch rows. */
  breaks: string;
  breaksText: string;
  /** A period with no class. */
  empty: string;
  grid: string;
  /** Title banner (when the title colour is "Match the cover"). */
  title: string;
  /** Lesson notes in blue and red ink. */
  inkBlue: string;
  inkRed: string;
  /** Today's column outline. */
  today: string;
  /** Sticky notes. Missing = your own note colours. */
  sticky?: string;
  stickyText?: string;
}

export type ClassStyle = 'fill' | 'bar' | 'highlight' | 'outline' | 'wash' | 'tape' | 'tint';
export type ClassStrength = 'soft' | 'normal' | 'vivid';
export type DeskPattern = 'none' | 'glow' | 'dots' | 'snow' | 'wood' | 'cork' | 'gradient' | 'grid';
export type PaperPattern = 'none' | 'graph' | 'dots' | 'chalk' | 'blueprint' | 'scanlines' | 'grain';
export type TabColours = 'rainbow' | 'one' | 'cover' | 'season';
export type TabShape = 'rounded' | 'square' | 'slim';
export type PageCorners = 'curl' | 'arrow' | 'hidden';
export type PageTurnEffect = 'flip' | 'slide' | 'fade' | 'instant';
export type TurnSpeed = 'slow' | 'normal' | 'fast';
/** Special touches only some built-in themes have (snowflakes, chalk underline…). */
export type ThemeFlair =
  | 'none'
  | 'seasons'
  | 'school'
  | 'chalk'
  | 'terminal'
  | 'pop'
  | 'bujo'
  | 'blueprint'
  | 'cork'
  | 'watercolour'
  | 'sunset'
  | 'fieldnotes';

export interface ThemeDef {
  id: string;
  name: string;
  /** One line under the name in the picker. */
  blurb?: string;
  /** The built-in theme this one was made from (custom themes). */
  basedOn?: string;
  builtIn?: boolean;
  colors: ThemeColors;
  /** Font ids from FONT_CHOICES. 'auto' = as now (system font, or your note font for notes). */
  fontHeading: string;
  fontLabels: string;
  fontNotes: string;
  classStyle: ClassStyle;
  classStrength: ClassStrength;
  corners: 'square' | 'rounded';
  gridWeight: 'none' | 'thin' | 'bold';
  sticky: 'paper' | 'flat' | 'pinned';
  rings: 'metal' | 'matching' | 'hidden';
  deskPattern: DeskPattern;
  paperPattern: PaperPattern;
  tabs: { colours: TabColours; color: string; today: string; shape: TabShape };
  pageCorners: PageCorners;
  pageTurn: PageTurnEffect;
  turnSpeed: TurnSpeed;
  flair: ThemeFlair;
  /** School Colours: the two colours the palette is built from. */
  schoolColors?: [string, string];
  /** Period labels, bell times, breaks and the Now marker. Missing = Quiet classic. */
  periods?: PeriodLook;
}

/** How a theme prints (Print / Export and ID cards). Remembered per theme. */
export interface PrintLook {
  look: 'light' | 'screen' | 'default';
  /** Light print / As on screen: header and row colours (off = white). */
  backgrounds: boolean;
  strength: ClassStrength;
  fonts: boolean;
}

export const DEFAULT_PRINT_LOOK: PrintLook = { look: 'light', backgrounds: true, strength: 'normal', fonts: true };
