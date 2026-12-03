// "● Synced 🔗💻" at the bottom right of the planner. Hover says where the file is saved, whether
// the Mac app (laptop) and the website (globe) both use it, and when each last saved.

import React from 'react';
import { Globe, Laptop, Link2 } from 'lucide-react';
import type { FileSyncStatus } from '../hooks/useLocalFileSync';
import { whenSaved, type SyncLinkView } from '../services/syncLinkInfo';

interface SyncStatusChipProps {
  status: FileSyncStatus;
  view: SyncLinkView;
  lastSavedAt: string | null;
  localSaving: boolean;
  onClick: () => void;
}

const AppIcon: React.FC<{ app: 'mac' | 'web'; className?: string }> = ({ app, className }) =>
  app === 'mac' ? <Laptop className={className} aria-hidden="true" /> : <Globe className={className} aria-hidden="true" />;

export const SyncStatusChip: React.FC<SyncStatusChipProps> = ({ status, view, lastSavedAt, localSaving, onClick }) => {
  const lastApp = view.rows.find((r) => r.last)?.app ?? view.rows[0]?.app ?? null;

  const { text, tone, tipTitle, tipLines } = (() => {
    switch (status) {
      case 'idle':
        return { text: 'Synced', tone: 'ok', tipTitle: view.title, tipLines: [] as string[] };
      case 'saving':
        return { text: 'Saving…', tone: 'busy', tipTitle: 'Saving to your sync file', tipLines: [view.shortPath ?? ''] };
      case 'needs-permission':
        return {
          text: 'Reconnect',
          tone: 'busy',
          tipTitle: 'Sync paused',
          tipLines: ['Click to allow access to your sync file again.'],
        };
      case 'conflict':
        return {
          text: 'Conflict',
          tone: 'warn',
          tipTitle: 'Changed on another computer',
          tipLines: ['Click to choose which copy to keep.'],
        };
      case 'error':
        return { text: 'Sync problem', tone: 'error', tipTitle: 'Sync problem', tipLines: ['Click for details.'] };
      default:
        return localSaving
          ? { text: 'Saving…', tone: 'busy', tipTitle: 'Saving in this browser', tipLines: [] }
          : {
              text: 'Not synced',
              tone: 'idle',
              tipTitle: 'Saved in this browser only',
              tipLines: ['Click to set up a sync file in iCloud, OneDrive or Dropbox.'],
            };
    }
  })();

  const idle = status === 'idle';
  const linkText = view.linked
    ? 'Linked: Mac app + website'
    : view.onlyApp
      ? `Only the ${view.onlyApp === 'mac' ? 'Mac app' : 'website'} uses this file`
      : null;
  const lastRow = view.rows.find((r) => r.last) ?? view.rows[0];
  const aria = idle
    ? `${text}. ${tipTitle}.${linkText ? ` ${linkText}.` : ''}${lastRow ? ` Last saved ${whenSaved(lastRow.at)} by the ${lastRow.label}.` : ''}`
    : `${text}. ${tipTitle}`;

  return (
    <button type="button" onClick={onClick} className={`sync-chip sync-chip-${tone}`} aria-label={aria}>
      <span className="sync-chip-dot" aria-hidden="true" />
      <span>{text}</span>
      {idle && view.linked && <Link2 className="sync-chip-saver" aria-hidden="true" />}
      {idle && lastApp && <AppIcon app={lastApp} className="sync-chip-saver" />}
      <span className="binder-tip binder-tip-up" role="tooltip">
        <strong>{tipTitle}</strong>
        {idle ? (
          <>
            {view.shortPath && <span className="binder-tip-mono">{view.shortPath}</span>}
            {linkText && (
              <span className={`sync-tip-badge ${view.linked ? 'sync-tip-badge-ok' : 'sync-tip-badge-warn'}`}>
                {view.linked && <Link2 aria-hidden="true" />}
                {linkText}
              </span>
            )}
            {view.rows.map((r) => (
              <span key={r.app} className="sync-tip-row">
                <AppIcon app={r.app} />
                <span>
                  <b>{r.label}</b> · saved {whenSaved(r.at)}
                  {r.last ? ' (last)' : ''}
                </span>
              </span>
            ))}
            {view.onlyApp && (
              <span className="sync-tip-row sync-tip-row-dim">
                <AppIcon app={view.onlyApp === 'mac' ? 'web' : 'mac'} />
                <span>{view.onlyApp === 'mac' ? 'Website' : 'Mac app'} · not linked yet</span>
              </span>
            )}
            {view.rows.length === 0 && lastSavedAt && <span>Last saved {whenSaved(lastSavedAt)}</span>}
            <span className="sync-tip-hint">Click for sync settings</span>
          </>
        ) : (
          tipLines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)
        )}
      </span>
    </button>
  );
};
