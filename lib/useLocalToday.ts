'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarData } from './types';

export function getDeviceLocalIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveDateForCalendar(
  calendar: CalendarData,
  localIso: string
): string {
  const dates = calendar.days.map((d) => d.date);
  if (dates.length === 0) return localIso;
  if (dates.includes(localIso)) return localIso;
  if (localIso < dates[0]) return dates[0];
  if (localIso > dates[dates.length - 1]) return dates[dates.length - 1];
  return dates.find((d) => d >= localIso) ?? dates[0];
}

export function useLocalToday(calendar: CalendarData) {
  const fallbackDate = calendar.days[0]?.date ?? '2026-12-21';
  const [deviceToday, setDeviceToday] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const current = getDeviceLocalIsoDate();
      setDeviceToday((prev) => (prev === current ? prev : current));
    };

    sync();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(sync, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, []);

  const resolvedToday = useMemo(
    () =>
      deviceToday
        ? resolveDateForCalendar(calendar, deviceToday)
        : fallbackDate,
    [calendar, deviceToday, fallbackDate]
  );

  return { deviceToday, resolvedToday };
}
