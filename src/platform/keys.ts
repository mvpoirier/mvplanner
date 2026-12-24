// Keyboard names for tooltips and messages: ⌘ on a Mac, Ctrl on Windows and Linux.

export function isMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad/i.test(nav.userAgentData?.platform || nav.platform || nav.userAgent || '');
}

/** '⌘' on a Mac, 'Ctrl+' elsewhere: `${modKey()}Z`. */
export const modKey = () => (isMac() ? '⌘' : 'Ctrl+');

/** The Redo shortcut as people know it: ⌘⇧Z on a Mac, Ctrl+Y elsewhere (Ctrl+Shift+Z works too). */
export const redoKeys = () => (isMac() ? '⌘⇧Z' : 'Ctrl+Y');

/** A phone or tablet: no keyboard shortcuts or right-click to mention. */
export const isTouch = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** Ends a message about a change. The message box shows an Undo button beside these. */
export const undoHint = (): string => (isTouch() ? 'Tap Undo to take it back.' : `${modKey()}Z to undo.`);

/** Whether a message offers Undo for the change it names. */
export const offersUndo = (message: string | null): boolean => !!message && /(to undo|undo to take it back)\.?$/i.test(message);

/** Shift as written next to the mod key: ⌘⇧X on a Mac, Ctrl+Shift+X elsewhere. */
export const withShift = (key: string) => (isMac() ? `⌘⇧${key}` : `Ctrl+Shift+${key}`);

/** Enter and Backspace as written after the mod key: ⌘↵ / ⌘⌫ on a Mac, Ctrl+Enter / Ctrl+Backspace elsewhere. */
export const enterKey = () => (isMac() ? '↵' : 'Enter');
export const backspaceKey = () => (isMac() ? '⌫' : 'Backspace');
