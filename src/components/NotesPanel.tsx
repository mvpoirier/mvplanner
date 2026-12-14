// The right-page panel: your notes and to-dos in one list (see TasksPanel.tsx).

import React from 'react';
import type { AcademicYearBinder } from '../types/planner';
import { NotesHeading } from './NotesHeading';
import { TasksPanel } from './TasksPanel';

export const NotesPanel: React.FC<{ binder: AcademicYearBinder; showHeading?: boolean }> = ({ binder, showHeading = true }) => (
  <div className="notes-panel">
    {showHeading && <NotesHeading />}
    <TasksPanel binder={binder} />
  </div>
);
