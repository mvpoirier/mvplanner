// Mac app startup check: turns what the app knows at launch (permissions, sync file, storage,
// today's timetable, reminder settings) into the rows of the "Getting MVPlanner ready" window.
// Pure: the window gathers the inputs, this decides what each row says and which fix it offers.

export type CheckState = 'ok' | 'warn' | 'bad' | 'checking';
export type PermState = 'granted' | 'prompt' | 'denied' | 'unavailable' | 'checking';

export type CheckId =
  | 'notifications'
  | 'fileAccess'
  | 'menuBar'
  | 'sync'
  | 'storage'
  | 'schoolYear'
  | 'reminders'
  | 'demo';

/** What a row's button does. Permission fixes can all run from one "Allow all" click. */
export type CheckFix =
  | 'allow-notifications'
  | 'allow-files'
  | 'allow-menu-bar'
  | 'open-permissions'
  | 'reconnect-sync'
  | 'open-sync'
  | 'open-reminders'
  | 'resume-reminders'
  | 'open-shelf'
  | 'restore-demo';

export interface StartupCheck {
  id: CheckId;
  title: string;
  state: CheckState;
  detail: string;
  fix?: CheckFix;
  fixLabel?: string;
}

export interface StartupInputs {
  notifications: PermState;
  fileAccess: PermState;
  menuBar: PermState;
  sync: {
    /** 'checking' until the remembered file has been looked for. */
    status: 'checking' | 'unlinked' | 'needs-permission' | 'idle' | 'saving' | 'conflict' | 'error' | 'unsupported';
    path: string | null;
    error: string | null;
    /** e.g. "the website (Chrome)" and when, from the file's stamp */
    lastSavedBy: { who: string; at: string } | null;
  };
  storage: {
    /** null while still loading */
    ok: boolean | null;
    error: string | null;
    /** ISO time of the newest saved version, null if none (undefined while loading) */
    lastBackupAt: string | null | undefined;
  };
  binder: {
    title: string;
    startDate: string;
    endDate: string;
    archived: boolean;
    isDemo: boolean;
  };
  today: {
    iso: string;
    isSchoolDay: boolean;
    /** "Day A (A16)" or null */
    dayLabel: string | null;
    /** "Week 16 of 44" or "Half-term" */
    weekLabel: string | null;
  };
  reminders: { enabled: boolean; leadMin: number; menuBar: boolean; pausedToday: boolean };
  hasDemo: boolean;
  /** For "today 7:02 AM" style times. */
  now: Date;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "7:02 AM", "yesterday 4:10 PM" or "Mon 30 Nov". */
export function whenText(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (sameDay(d, now)) return `today ${time}`;
  if (sameDay(d, new Date(now.getTime() - 864e5))) return `yesterday ${time}`;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "~/Library/Mobile Documents/com~apple~CloudDocs/MVPlanner/x.json" → "iCloud Drive › MVPlanner". */
export function prettySyncPath(path: string | null): string {
  if (!path) return 'your sync file';
  let p = path.replace(/^\/Users\/[^/]+/, '~');
  const known: [RegExp, string][] = [
    [/^~\/Library\/Mobile Documents\/com~apple~CloudDocs/, 'iCloud Drive'],
    [/^~\/Library\/CloudStorage\/OneDrive[^/]*/, 'OneDrive'],
    [/^~\/Library\/CloudStorage\/Dropbox[^/]*/, 'Dropbox'],
    [/^~\/Library\/CloudStorage\/GoogleDrive[^/]*(\/My Drive)?/, 'Google Drive'],
    [/^~\/Library\/CloudStorage\/Box[^/]*/, 'Box'],
    [/^~\/Dropbox/, 'Dropbox'],
    [/^~\/OneDrive/, 'OneDrive'],
    [/^~\/Documents/, 'Documents'],
  ];
  const account = p.match(/^~\/Library\/CloudStorage\/GoogleDrive-([^/]+)/)?.[1];
  for (const [re, plain] of known) {
    const label = plain === 'Google Drive' && account ? `Google Drive (${account})` : plain;
    if (re.test(p)) {
      p = p.replace(re, label);
      break;
    }
  }
  const parts = p.split('/').filter(Boolean);
  if (parts.length > 1 && /\.json$/i.test(parts[parts.length - 1])) parts.pop(); // the file name is always the same
  return parts.join(' › ');
}

const permRow = (
  id: CheckId,
  title: string,
  st: PermState,
  okText: string,
  needText: string,
  allowFix: CheckFix,
  missingState: 'bad' | 'warn' = 'bad',
): StartupCheck => {
  if (st === 'checking') return { id, title, state: 'checking', detail: 'Checking…' };
  if (st === 'granted') return { id, title, state: 'ok', detail: okText };
  if (st === 'denied')
    return {
      id,
      title,
      state: missingState,
      detail: `Turned off. ${needText} Turn it on in the app's Permissions.`,
      fix: 'open-permissions',
      fixLabel: 'Open Permissions',
    };
  if (st === 'unavailable') return { id, title, state: 'warn', detail: `Not available on this Mac. ${needText}` };
  return { id, title, state: missingState, detail: `Not allowed yet. ${needText}`, fix: allowFix, fixLabel: 'Allow' };
};

export function buildStartupChecks(i: StartupInputs): StartupCheck[] {
  const rows: StartupCheck[] = [];

  rows.push(
    permRow(
      'notifications',
      'Notifications',
      i.notifications,
      i.reminders.enabled ? 'Allowed · lesson reminders can pop up' : 'Allowed',
      'Lesson reminders won’t pop up.',
      'allow-notifications',
    ),
  );

  rows.push(
    permRow(
      'fileAccess',
      'Full file access',
      i.fileAccess,
      'Allowed · sync file and printing work',
      'Needed to save to your sync file and to print (printing falls back to the browser).',
      'allow-files',
    ),
  );

  if (!i.reminders.menuBar && i.menuBar !== 'checking') {
    rows.push({ id: 'menuBar', title: 'Menu bar', state: 'ok', detail: 'Off (you turned it off in Reminders)' });
  } else {
    rows.push(
      permRow(
        'menuBar',
        'Menu bar',
        i.menuBar,
        'Allowed · your next lesson shows in the menu bar',
        'Your next lesson won’t show in the menu bar.',
        'allow-menu-bar',
        'warn',
      ),
    );
  }

  // Sync file
  const s = i.sync;
  const where = prettySyncPath(s.path);
  const by = s.lastSavedBy ? ` · last saved by ${s.lastSavedBy.who}, ${whenText(s.lastSavedBy.at, i.now)}` : '';
  const sync = (state: CheckState, detail: string, fix?: CheckFix, fixLabel?: string): StartupCheck => ({
    id: 'sync',
    title: 'Sync file',
    state,
    detail,
    ...(fix ? { fix, fixLabel } : {}),
  });
  switch (s.status) {
    case 'checking':
      rows.push(sync('checking', s.path ? `Checking ${where}…` : 'Checking…'));
      break;
    case 'idle':
    case 'saving':
      rows.push(sync('ok', `${where} · up to date${by}`));
      break;
    case 'needs-permission':
      rows.push(sync('warn', `${where} · waiting for file access`, 'reconnect-sync', 'Allow'));
      break;
    case 'conflict':
      rows.push(sync('bad', `This Mac and ${where} both have changes. Choose which copy to keep.`, 'open-sync', 'Choose'));
      break;
    case 'error':
      rows.push(sync('bad', s.error ?? 'The sync file can’t be reached.', 'open-sync', 'Open sync file'));
      break;
    default:
      rows.push(sync('warn', 'Not linked · your work is saved on this Mac only', 'open-sync', 'Link'));
  }

  // Saved on this Mac
  const st = i.storage;
  if (st.ok === null || st.lastBackupAt === undefined) {
    rows.push({ id: 'storage', title: 'Saved on this Mac', state: 'checking', detail: 'Checking…' });
  } else if (!st.ok) {
    rows.push({
      id: 'storage',
      title: 'Saved on this Mac',
      state: 'bad',
      detail: st.error ?? 'Changes can’t be saved on this Mac. Back up now from ⚙ Settings → Sync & backup.',
    });
  } else {
    rows.push({
      id: 'storage',
      title: 'Saved on this Mac',
      state: 'ok',
      detail: st.lastBackupAt
        ? `Storage working · last backup ${whenText(st.lastBackupAt, i.now)}`
        : 'Storage working · first daily backup is made today',
    });
  }

  // School year
  const b = i.binder;
  const t = i.today;
  if (b.archived) {
    rows.push({
      id: 'schoolYear',
      title: 'School year',
      state: 'warn',
      detail: `${b.title} is archived (read-only). Open this year’s timetable.`,
      fix: 'open-shelf',
      fixLabel: 'Open shelf',
    });
  } else if (t.iso < b.startDate || t.iso > b.endDate) {
    rows.push({
      id: 'schoolYear',
      title: 'School year',
      state: 'warn',
      detail: `Today is outside ${b.title} (${b.startDate} to ${b.endDate}). Open or set up this year’s timetable.`,
      fix: 'open-shelf',
      fixLabel: 'Open shelf',
    });
  } else {
    const day = t.isSchoolDay ? `today is ${t.dayLabel ?? 'a school day'}` : 'no lessons today';
    rows.push({
      id: 'schoolYear',
      title: 'School year',
      state: 'ok',
      detail: [b.title, day, t.weekLabel].filter(Boolean).join(' · '),
    });
  }

  // Reminders
  const r = i.reminders;
  if (!r.enabled) {
    rows.push({ id: 'reminders', title: 'Reminders', state: 'warn', detail: 'Off', fix: 'open-reminders', fixLabel: 'Change' });
  } else if (r.pausedToday) {
    rows.push({ id: 'reminders', title: 'Reminders', state: 'warn', detail: 'Paused for today', fix: 'resume-reminders', fixLabel: 'Resume' });
  } else {
    rows.push({
      id: 'reminders',
      title: 'Reminders',
      state: 'ok',
      detail: r.leadMin === 0 ? 'On · at the start of each lesson' : `On · ${r.leadMin} min before each lesson`,
      fix: 'open-reminders',
      fixLabel: 'Change',
    });
  }

  rows.push(
    i.hasDemo
      ? { id: 'demo', title: 'Demo binder', state: 'ok', detail: 'Available on the shelf' }
      : { id: 'demo', title: 'Demo binder', state: 'warn', detail: 'Missing from the shelf', fix: 'restore-demo', fixLabel: 'Put back' },
  );

  return rows;
}

/** Fixes that are just permission requests: "Allow all" asks for them together. */
export const PERMISSION_FIXES: CheckFix[] = ['allow-notifications', 'allow-files', 'allow-menu-bar'];

export function summariseChecks(rows: StartupCheck[]) {
  const checking = rows.filter((r) => r.state === 'checking').length;
  const problems = rows.filter((r) => r.state === 'bad' || r.state === 'warn');
  const allowable = rows.filter((r) => r.fix && (PERMISSION_FIXES.includes(r.fix) || r.fix === 'reconnect-sync'));
  return {
    checking,
    done: checking === 0,
    passed: rows.length - checking - problems.length,
    total: rows.length,
    problems,
    allowable,
    /** How many things "Allow all" asks for: the sync file comes back with file access, so it isn't counted twice. */
    allowCount: allowable.filter((r) => r.fix !== 'reconnect-sync' || !allowable.some((x) => x.fix === 'allow-files')).length,
    allOk: checking === 0 && problems.length === 0,
  };
}
