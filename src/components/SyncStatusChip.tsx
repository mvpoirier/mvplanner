// "● Synced 🔗 🌐💻📱" at the top of the binder's right page (and under the phone view). One icon for
// each app that uses the file: web browser (globe), Mac app (laptop), phone. The one that saved
// last is bright. Hover says where the file is saved and when each app last saved.

import React from 'react';
import { Globe, Laptop, Link2, Smartphone } from 'lucide-react';
import type { FileSyncStatus } from '../hooks/useLocalFileSync';
import type { SyncApp } from '../services/localFileSync';
import { appLabel, whenSaved, type SyncLinkView } from '../services/syncLinkInfo';

interface SyncStatusChipProps {
  status: FileSyncStatus;
  view: SyncLinkView;
  lastSavedAt: string | null;
  localSaving: boolean;
  onClick: () => void;
}

export const AppIcon: React.FC<{ app: SyncApp; className?: string }> = ({ app, className }) =>
  app === 'mac' ? (
    <Laptop className={className} aria-hidden="true" />
  ) : app === 'phone' ? (
    <Smartphone className={className} aria-hidden="true" />
  ) : (
    <Globe className={className} aria-hidden="true" />
  );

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
              tipLines: ['Click to set up a sync file in iCloud, OneDrive, Dropbox or Google Drive.'],
            };
    }
  })();

  const idle = status === 'idle';
  const linkText = view.linkText;
  // Badge order (web browser, Mac app, phone), not save order, so the icons don't jump around.
  const badgeApps = (['web', 'mac', 'phone'] as const).filter((a) => view.rows.some((r) => r.app === a));
  const lastRow = view.rows.find((r) => r.last) ?? view.rows[0];
  const aria = idle
    ? `${text}. ${tipTitle}.${linkText ? ` ${linkText}.` : ''}${lastRow ? ` Last saved ${whenSaved(lastRow.at)} by the ${lastRow.label}.` : ''}`
    : `${text}. ${tipTitle}`;

  return (
    <button type="button" onClick={onClick} className={`sync-chip sync-chip-${tone}`} aria-label={aria}>
      <span className="sync-chip-dot" aria-hidden="true" />
      <span>{text}</span>
      {idle && view.linked && <Link2 className="sync-chip-saver" aria-hidden="true" />}
      {idle &&
        badgeApps.map((a) => (
          <AppIcon key={a} app={a} className={`sync-chip-saver${a === lastApp || badgeApps.length === 1 ? '' : ' sync-chip-saver-dim'}`} />
        ))}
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
            {view.rows.length > 0 &&
              view.missing.map((a) => (
                <span key={a} className="sync-tip-row sync-tip-row-dim">
                  <AppIcon app={a} />
                  <span>{appLabel(a)} · not linked yet</span>
                </span>
              ))}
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
