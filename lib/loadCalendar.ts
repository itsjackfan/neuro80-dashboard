import fs from 'fs';
import path from 'path';
import { CalendarData } from './types';

export function loadCalendar(): { data: CalendarData; source: string } {
  const primary = path.join(process.cwd(), 'config', 'calendar.json');
  const fallback = path.join(process.cwd(), 'calendar.json');
  const target = fs.existsSync(primary) ? primary : fallback;
  const source = target === primary ? 'config/calendar.json' : './calendar.json';
  const raw = fs.readFileSync(target, 'utf8');
  const parsed = JSON.parse(raw) as CalendarData;
  return {
    data: {
      ...parsed,
      days: [...parsed.days].sort((a, b) => a.date.localeCompare(b.date)),
    },
    source,
  };
}
