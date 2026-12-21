import { CoreTask, SrTask } from './types';

export const GLOBAL_HARD_CAP = 4.0;
export const WEEKS_12_START = '2026-12-21';
export const WEEKS_12_END = '2026-12-31';
export const WEEKS_12_CORE_CAP = 1.5;
export const WEEKS_12_SR_CAP = 0.5;
export const WEEKS_12_TOTAL_CAP = 2.0;
export const LOCKED_HOLIDAY_DATES = new Set(['2026-12-25', '2027-01-01']);

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function parseIsoParts(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatShortDate(iso: string): string {
  const dt = parseIsoParts(iso);
  return `${MONTH_SHORT[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

export function formatDayNumber(iso: string): number {
  return Number(iso.split('-')[2]);
}

export function formatMonthShort(iso: string): string {
  const dt = parseIsoParts(iso);
  return MONTH_SHORT[dt.getUTCMonth()];
}

export function formatDayHeader(iso: string): string {
  const dt = parseIsoParts(iso);
  return `${WEEKDAY_LONG[dt.getUTCDay()]}, ${MONTH_SHORT[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

export function formatWeekdayLong(iso: string): string {
  const dt = parseIsoParts(iso);
  return WEEKDAY_LONG[dt.getUTCDay()];
}

export function getIsoWeekdayIndex(iso: string): number {
  const utcDay = parseIsoParts(iso).getUTCDay();
  return (utcDay + 6) % 7;
}

export function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100;
}

export function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes <= 0) return '0 min';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins} min`;
  const hrLabel = hrs === 1 ? '1 hr' : `${hrs} hrs`;
  if (mins === 0) return hrLabel;
  return `${hrLabel} ${mins} min`;
}

export function formatCompactHours(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  if (Number.isInteger(rounded)) return `${rounded}h`;
  return `${Number(rounded.toFixed(2))}h`;
}

export function getCoreGroupKey(task: CoreTask): string {
  if (task.category === 'lecture' && task.lecture) {
    return `lecture:${task.lecture}`;
  }
  return `${task.category}:${task.id.replace(/-p\d+$/, '')}`;
}

export function getShortTaskLabel(task: CoreTask): string {
  if (task.category === 'lecture' && task.lecture) {
    const num = task.lecture.replace(/^L/, '');
    return task.part ? `Lec ${num} (${task.part.current}/${task.part.total})` : `Lec ${num}`;
  }
  if (task.category === 'pset') {
    const match = task.title.match(/Problem Set (\d+)/i);
    const base = match ? `Set ${match[1]}` : task.title;
    return task.part ? `${base} (${task.part.current}/${task.part.total})` : base;
  }
  if (task.category === 'exam') {
    const match = task.title.match(/Exam (\d+)/i);
    return match ? `Exam ${match[1]}` : task.title;
  }
  if (task.category === 'review') {
    const match = task.title.match(/Exam (\d+)/i);
    return match ? `Exam ${match[1]} review` : task.title;
  }
  return task.title;
}

export function friendlyTaskTitle(task: CoreTask): string {
  if (task.category === 'lecture' && task.lecture) {
    const num = task.lecture.replace(/^L/, '');
    return task.part
      ? `Lecture ${num} (Part ${task.part.current} of ${task.part.total})`
      : `Lecture ${num}`;
  }
  if (task.category === 'pset') {
    const match = task.title.match(/Problem Set (\d+)/i);
    const num = match ? match[1] : '';
    const rangeMatch = task.title.match(/L(\d+)-L(\d+)/i);
    if (task.part) {
      return `Problem Set ${num} (Part ${task.part.current} of ${task.part.total})`;
    }
    if (rangeMatch) {
      return `Problem Set ${num} (Lectures ${rangeMatch[1]}–${rangeMatch[2]})`;
    }
    return `Problem Set ${num}`;
  }
  if (task.category === 'exam') {
    const match = task.title.match(/Exam (\d+)/i);
    return match ? `Practice Exam ${match[1]}` : task.title;
  }
  if (task.category === 'review') {
    const match = task.title.match(/Exam (\d+)/i);
    return match ? `Review Practice Exam ${match[1]}` : task.title;
  }
  return task.title;
}

export function friendlyReviewLabel(intervalUnits: 1 | 3 | 7): string {
  if (intervalUnits === 1) return '1st review';
  if (intervalUnits === 3) return '2nd review';
  return '3rd review';
}

export function friendlyLectureLabel(lecture: string): string {
  return `Lecture ${lecture.replace(/^L/, '')}`;
}

export function friendlyTaskSubline(task: CoreTask): string {
  const eta = `~${formatHours(task.estimated_hours)}`;

  if (task.category === 'lecture') {
    if (task.part) {
      return task.part.current === 1
        ? `First half · ${eta} — easy pace, just start.`
        : `Second half · ${eta} — almost wrapped up.`;
    }
    if (task.difficulty === 'hard') {
      return `Full lecture · ${eta} — take your time with this one.`;
    }
    return `Full lecture · ${eta} — smooth one, you've got this.`;
  }

  if (task.category === 'pset') {
    if (task.part) {
      return task.part.current === 1
        ? `Part 1 of the problem set · ${eta} — warm up gently.`
        : `Finish the problem set · ${eta} — home stretch.`;
    }
    return `Full problem set · ${eta} — take breaks when you need.`;
  }

  if (task.category === 'exam') {
    const isFinal = /2/.test(task.title);
    return isFinal
      ? `Timed practice exam · ${eta} — trust what you know.`
      : `Timed practice exam · ${eta} — just a calm dry run.`;
  }

  if (task.category === 'review') {
    const isFinal = /2/.test(task.title);
    return isFinal
      ? `Go over answers · ${eta} — final lap.`
      : `Go over answers · ${eta} — spot the easy wins.`;
  }

  return `${eta} — one step at a time.`;
}

export function friendlyReviewSubline(task: SrTask): string {
  const eta = `~${formatHours(task.estimated_hours)}`;
  if (task.interval_units === 1) {
    return `Quick recall check · ${eta} — keep it light.`;
  }
  if (task.interval_units === 3) {
    return `Second pass from memory · ${eta} — it clicks faster.`;
  }
  return `Final quick refresh · ${eta} — almost locked in.`;
}

export function friendlyDayNote(note: string): string {
  if (!note) return '';
  const trimmed = note.trim();
  if (/flex buffer/i.test(trimmed)) return '';
  if (/Christmas Day/i.test(trimmed)) return 'Christmas Day — take the day off.';
  if (/New Year's Day/i.test(trimmed)) return "New Year's Day — take the day off.";
  return trimmed
    .replace(/\bSR\b/g, 'quick review')
    .replace(/\bPset\s*(\d+)/gi, 'Problem Set $1')
    .replace(/\bL(\d+)-L(\d+)\b/g, 'Lectures $1–$2')
    .replace(/\bL(\d+)\b/g, 'Lecture $1')
    .replace(/\b0\.5h\b/g, '30 min')
    .replace(/\b1\.5h\b/g, '1 hr 30 min')
    .replace(/\b2\.0h\b/g, '2 hrs')
    .replace(/\b2\.5h\b/g, '2 hrs 30 min')
    .replace(/\b3\.0h\b/g, '3 hrs')
    .replace(/\b4\.0h\b/g, '4 hrs')
    .replace(/\bhard core\b/gi, 'deeper topics')
    .replace(/\s*\(hard cap [^)]*\)/gi, '')
    .replace(/\s*\([^)]*total\)/gi, '');
}

export function isHardLectureTask(task: CoreTask): boolean {
  return task.category === 'lecture' && task.difficulty === 'hard';
}

export function isLectureL12toL20(lecture: string): boolean {
  const match = lecture.match(/^L(\d+)$/);
  if (!match) return false;
  const num = Number(match[1]);
  return num >= 12 && num <= 20;
}

export function lectureNumber(lecture: string): number {
  return Number(lecture.replace(/^L/, ''));
}
