// Phone view → More: search, then the same tools the binder has on a computer, so the
// website, the Mac app and the phone can all do the same things.

import { openEventsList } from '../EventEditor';
import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { AcademicYearBinder } from '../../types/planner';
import type { ResolvedSchedule } from '../../engine/cycleEngine';
import type { SearchHit } from '../../engine/search';
import { SearchBox } from '../SearchBox';
import { OpensOffline } from '../UpdateBar';
import type { PhoneLayout } from '../SidePanel';
import { openPrivacySettings } from '../PrivacyMode';

interface PhoneMoreProps {
  binder: AcademicYearBinder;
  schedule: ResolvedSchedule;
  themeName: string;
  syncChip: React.ReactNode;
  phoneLayout: PhoneLayout;
  onPhoneLayout: (l: PhoneLayout) => void;
  onSearchPick: (hit: SearchHit) => void;
  onTools: () => void;
  onClassView: () => void;
  onToPlan: () => void;
  onLastYear: () => void;
  onTwoClasses: () => void;
  onReminders: () => void;
  onSchedule: () => void;
  onExport: () => void;
  onThemes: () => void;
  onSync: () => void;
  onMenu: () => void;
}

const Row: React.FC<{ icon: string; title: string; sub?: React.ReactNode; onClick: () => void; disabled?: boolean }> = ({
  icon,
  title,
  sub,
  onClick,
  disabled,
}) => (
  <button type="button" className="ph-more-row" onClick={onClick} disabled={disabled}>
    <span className="ph-more-icon" aria-hidden>
      {icon}
    </span>
    <span className="ph-more-text">
      <span className="ph-more-title">{title}</span>
      {sub && <span className="ph-more-sub">{sub}</span>}
    </span>
    <ChevronRight className="w-4 h-4 ph-more-chev" aria-hidden />
  </button>
);

export const PhoneMore: React.FC<PhoneMoreProps> = (p) => (
  <div className="ph-more">
    <SearchBox binder={p.binder} schedule={p.schedule} onPick={p.onSearchPick} className="ph-search" />

    <div className="ph-section">CLASSROOM</div>
    <div className="ph-more-group">
      <Row icon="🎲" title="Classroom tools" sub="Classes, seating, groups, random, timer" onClick={p.onTools} />
    </div>

    <div className="ph-section">PLANNING</div>
    <div className="ph-more-group">
      <Row icon="📚" title="Class View" sub="Every lesson for one class" onClick={p.onClassView} />
      <Row icon="📝" title="To plan" sub="Lessons with no plan yet" onClick={p.onToPlan} />
      <Row icon="👥" title="Same course, two classes" sub="Copy lessons to another class" onClick={p.onTwoClasses} />
      <Row
        icon="↩️"
        title="Last year’s lessons"
        sub={p.binder.archived ? 'Archived timetable: read only' : 'Bring a class’s lessons across'}
        onClick={p.onLastYear}
        disabled={p.binder.archived}
      />
      <Row icon="📅" title="Events" sub="One-off and repeating events" onClick={openEventsList} />
      <Row icon="🔔" title="Reminders" sub="A notification before each lesson" onClick={p.onReminders} />
      <Row
        icon="🗓"
        title="Edit schedule"
        sub={p.binder.archived ? 'Archived timetable: read only' : 'Classes, periods, cycle, end of year'}
        onClick={p.onSchedule}
        disabled={p.binder.archived}
      />
      <Row icon="🖨" title="Print / Export" sub="Binder pages, ID card, PDF, Excel, calendar" onClick={p.onExport} />
    </div>

    <div className="ph-section">LOOK &amp; SYNC</div>
    <div className="ph-more-group">
      <Row icon="🙈" title="Privacy mode" sub="Hide plans, notes and events; hide by itself" onClick={openPrivacySettings} />
      <Row icon="🎨" title="Theme" sub={p.themeName} onClick={p.onThemes} />
      <Row icon="🔗" title="Sync file" sub={<span className="ph-more-chip">{p.syncChip}</span>} onClick={p.onSync} />
      <label className="ph-more-row">
        <span className="ph-more-icon" aria-hidden>
          📱
        </span>
        <span className="ph-more-text">
          <span className="ph-more-title">Phone layout</span>
          <span className="ph-more-sub">Turn the phone sideways to see the binder</span>
        </span>
        <select
          value={p.phoneLayout}
          onChange={(e) => p.onPhoneLayout(e.target.value as PhoneLayout)}
          aria-label="Phone layout"
        >
          <option value="rotate">Rotate</option>
          <option value="phone">Always phone</option>
          <option value="binder">Always binder</option>
        </select>
      </label>
    </div>

    <div className="ph-section">EVERYTHING ELSE</div>
    <div className="ph-more-group">
      <Row icon="☰" title="Full menu" sub="Timetables, saved versions, backups, setup" onClick={p.onMenu} />
    </div>
    <div className="ph-version">MVPlanner v{__APP_VERSION__}<OpensOffline /></div>
  </div>
);
