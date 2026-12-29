// Shown instead of a blank page when MVPlanner can't draw itself: the saved plans are still in this
// browser, so offer them as a file.

import React from 'react';
import { downloadStoredCopy } from '../services/backup';

export class CrashScreen extends React.Component<{ children: React.ReactNode }, { failed: boolean; note: string }> {
  state = { failed: false, note: '' };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('MVPlanner stopped:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const download = () =>
      void downloadStoredCopy().then(
        (found) => this.setState({ note: found ? 'Downloaded.' : 'There are no saved plans in this browser.' }),
        () => this.setState({ note: 'This browser couldn’t read the saved plans.' }),
      );
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
        <div role="alert" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-3 text-sm text-slate-700">
          <h1 className="text-base font-bold text-slate-900">MVPlanner Couldn’t Open</h1>
          <p>Something went wrong, but your plans are still saved in this browser. Try opening it again. If that doesn’t help, download your plans and send the file to whoever helps you.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.location.reload()} className="h-9 px-3 rounded-lg bg-blue-700 text-white font-semibold cursor-pointer">
              Open Again
            </button>
            <button type="button" onClick={download} className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer">
              Download My Plans
            </button>
          </div>
          <p role="status" className="text-xs text-slate-500">{this.state.note}</p>
        </div>
      </div>
    );
  }
}
