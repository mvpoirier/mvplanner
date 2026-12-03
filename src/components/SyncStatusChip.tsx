// "● Synced 💻" at the bottom right of the planner. Hover says where it's saved, when, and whether
// the Mac app (laptop) or the website (globe) saved it last.

import React from 'react';
import { Globe, Laptop } from 'lucide-react';
import type { FileSyncStatus } from '../hooks/useLocalFileSync';
import { describeSaver, type SyncSavedBy } from '../services/localFileSync';

interface SyncStatusChipProps {
  status: FileSyncStatus;
  fileName: string | null;
  filePath: string | null;
  lastSavedAt: string | null;
  /** Which app wrote the sync file last (null for files written before v1.12). */
  lastSavedBy?: SyncSavedBy | null;
  localSaving: boolean;
  onClick: () => void;
}

/** "~/Library/Mobile Documents/com~apple~CloudDocs/MVPlanner/x.json" → "iCloud Drive" */
function placeName(path: string | null): string | null {
  if (!path) return null;
  if (path.includes('com~apple~CloudDocs')) return 'iCloud Drive';
  const cs = path.match(/CloudStorage\/([^/]+)/)?.[1];
  if (cs) return cs.replace(/^OneDrive-?/, 'OneDrive ').replace(/^GoogleDrive-.*/, 'Google Drive').replace(/-/g, ' ').trim();
  if (/\/Dropbox\//.test(path)) return 'Dropbox';
  if (/\/OneDrive\//.test(path)) return 'OneDrive';
  return null;
}
const shortPath = (path: string) => {
  const parts = path.split('/');
  return parts.slice(-2).join('/');
};
const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : null;

export const SyncStatusChip: React.FC<SyncStatusChipProps> = ({
  status,
  fileName,
  filePath,
  lastSavedAt,
  lastSavedBy = null,
  localSaving,
  onClick,
}) => {
  const place = placeName(filePath);
  const saved = time(lastSavedBy?.at ?? lastSavedAt);
  const SaverIcon = lastSavedBy ? (lastSavedBy.app === 'mac' ? Laptop : Globe) : null;
  const savedLine =
    saved || lastSavedBy ? `Last saved${saved ? ` ${saved}` : ''}${lastSavedBy ? ` by ${describeSaver(lastSavedBy)}` : ''}` : '';

  const { text, tone, tipTitle, tipLines } = (() => {
    switch (status) {
      case 'idle':
        return {
          text: 'Synced',
          tone: 'ok',
          tipTitle: place ? `Saved to ${place}` : 'Saved to your sync file',
          tipLines: [filePath ? shortPath(filePath) : (fileName ?? ''), 'Click for sync settings'],
        };
      case 'saving':
        return { text: 'Saving…', tone: 'busy', tipTitle: 'Saving to your sync file', tipLines: [filePath ?? fileName ?? ''] };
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

  const showSaver = status === 'idle' && !!savedLine;
  const lines = tipLines.filter(Boolean);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`sync-chip sync-chip-${tone}`}
      aria-label={`${text}. ${tipTitle}${showSaver ? `. ${savedLine}` : ''}`}
    >
      <span className="sync-chip-dot" aria-hidden="true" />
      <span>{text}</span>
      {status === 'idle' && SaverIcon && <SaverIcon className="sync-chip-saver" aria-hidden="true" />}
      <span className="binder-tip binder-tip-up" role="tooltip">
        <strong>{tipTitle}</strong>
        {lines.map((l, i) => (
          <React.Fragment key={i}>
            {showSaver && i === lines.length - 1 && (
              <span className="sync-tip-saver">
                {SaverIcon && <SaverIcon aria-hidden="true" />}
                {savedLine}
              </span>
            )}
            <span className={i === 0 && filePath && status === 'idle' ? 'binder-tip-mono' : undefined}>{l}</span>
          </React.Fragment>
        ))}
      </span>
    </button>
  );
};
