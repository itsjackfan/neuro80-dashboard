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

function pickLine(seed: string, lines: string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return lines[Math.abs(hash) % lines.length];
}

export function friendlyTaskSubline(task: CoreTask): string {
  const eta = `~${formatHours(task.estimated_hours)}`;

  if (task.category === 'lecture') {
    if (task.part) {
      return task.part.current === 1
        ? `First half · ${eta} — ${pickLine(task.id, [
            'easy pace, Angelina.',
            'just get a foothold today.',
            'half is plenty for now.',
            'slow and steady wins this.',
          ])}`
        : `Second half · ${eta} — ${pickLine(task.id, [
            'you already did the hard start.',
            'wrap this one up, Angelina.',
            'home stretch on this lecture.',
            'almost off your plate.',
          ])}`;
    }
    if (task.difficulty === 'hard') {
      return `Full lecture · ${eta} — ${pickLine(task.id, [
        'dense one, take breaks, Angelina.',
        'no rush — let it sink in.',
        'tricky topic, future-you will thank you.',
        'tea recommended for this one.',
      ])}`;
    }
    return `Full lecture · ${eta} — ${pickLine(task.id, [
      'smooth one, Angelina.',
      'nice momentum builder.',
      'lighter one — enjoy the flow.',
      "you've got this down.",
    ])}`;
  }

  if (task.category === 'pset') {
    if (task.part) {
      return task.part.current === 1
        ? `First chunk of the problem set · ${eta} — ${pickLine(task.id, [
            'warm up gently, Angelina.',
            'just chip away at it.',
            'getting started is half of it.',
          ])}`
        : `Rest of the problem set · ${eta} — ${pickLine(task.id, [
            'you know the drill now.',
            'finish strong, Angelina.',
            'last stretch on this set.',
          ])}`;
    }
    return `Full problem set · ${eta} — ${pickLine(task.id, [
      'messy drafts count, Angelina.',
      'pause whenever your brain asks.',
      'one problem at a time.',
      'practice makes it stick.',
    ])}`;
  }

  if (task.category === 'exam') {
    const isFinal = /2/.test(task.title);
    return isFinal
      ? `Timed practice exam · ${eta} — trust your prep, Angelina.`
      : `Timed practice exam · ${eta} — just a calm dry run, Angelina.`;
  }

  if (task.category === 'review') {
    const isFinal = /2/.test(task.title);
    return isFinal
      ? `Go over answers · ${eta} — you made it, Angelina.`
      : `Go over answers · ${eta} — spot the easy wins.`;
  }

  return `${eta} — one step at a time, Angelina.`;
}

export function friendlyReviewSubline(task: SrTask): string {
  const eta = `~${formatHours(task.estimated_hours)}`;
  if (task.interval_units === 1) {
    return `Quick recall · ${eta} — ${pickLine(task.id, [
      'keep it light, Angelina.',
      'just a fast skim from memory.',
      'no perfection needed here.',
      'peek, recall, move on.',
    ])}`;
  }
  if (task.interval_units === 3) {
    return `Second pass · ${eta} — ${pickLine(task.id, [
      'it clicks faster this time.',
      'surprise yourself, Angelina.',
      'shorter than it looks.',
      'shaking loose the cobwebs.',
    ])}`;
  }
  return `Final refresh · ${eta} — ${pickLine(task.id, [
    'basically locked in now.',
    'victory lap, Angelina.',
    'one last quick check.',
    'look how much stuck.',
  ])}`;
}

export function friendlyDeckSubline(
  lecture: string,
  mode: 'learn' | 'review',
  extraFocus: boolean,
  parts: number,
  estimatedHours: number,
  reviewHours: number
): string {
  if (mode === 'learn') {
    const eta = `~${formatHours(estimatedHours)}`;
    if (parts > 1) {
      return `${parts} parts · ${eta} — ${pickLine(`${lecture}-l`, [
        'split it up, Angelina.',
        'chunk it gently.',
        'two sittings is totally fair.',
      ])}`;
    }
    if (extraFocus) {
      return `Full lecture · ${eta} — ${pickLine(`${lecture}-l`, [
        'take your time, Angelina.',
        'bring a snack for this one.',
        'deep one — go steady.',
      ])}`;
    }
    return `Full lecture · ${eta} — ${pickLine(`${lecture}-l`, [
      'nice easy start, Angelina.',
      'lighter one to cruise through.',
      'smooth sailing today.',
      "you're moving right along.",
    ])}`;
  }

  const eta = `~${formatHours(reviewHours || 0.5)}`;
  return `Quick review · ${eta} — ${pickLine(`${lecture}-r`, [
    'it comes back fast, Angelina.',
    'just test what stuck.',
    'quick confidence boost.',
    'lighter pass this round.',
  ])}`;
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
