'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  formatDayHeader,
  friendlyLectureLabel,
  friendlyReviewLabel,
  friendlyReviewSubline,
  friendlyTaskSubline,
  friendlyTaskTitle,
  isHardLectureTask,
} from '@/lib/format';
import { CalendarData, CoreTask, SrTask } from '@/lib/types';
import { useStudyState } from '@/lib/useStudyState';
import { buildEffectiveSchedule } from '@/lib/validators';

interface TodayViewProps {
  calendar: CalendarData;
}

function getDefaultDate(calendar: CalendarData): string {
  const dates = calendar.days.map((d) => d.date);
  const first = dates[0] ?? '2026-12-21';
  const last = dates[dates.length - 1] ?? '2027-01-14';
  const now = new Date();
  const localIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
  if (localIso >= first && localIso <= last && dates.includes(localIso)) {
    return localIso;
  }
  return first;
}

export function TodayView({ calendar }: TodayViewProps) {
  const { state, toggleComplete } = useStudyState();

  const defaultDate = useMemo(() => getDefaultDate(calendar), [calendar]);
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('date');
    if (requested && calendar.days.some((d) => d.date === requested)) {
      setSelectedDate(requested);
    } else {
      setSelectedDate(defaultDate);
    }
  }, [calendar.days, defaultDate]);

  const effectiveDays = useMemo(
    () => buildEffectiveSchedule(calendar, state),
    [calendar, state]
  );

  const dayIndex = Math.max(
    0,
    effectiveDays.findIndex((d) => d.day.date === selectedDate)
  );
  const entry = effectiveDays[dayIndex];
  const prevDay = dayIndex > 0 ? effectiveDays[dayIndex - 1].day.date : null;
  const nextDay =
    dayIndex < effectiveDays.length - 1
      ? effectiveDays[dayIndex + 1].day.date
      : null;

  const { day, coreTasks, srTasks, budget } = entry;
  const totalTasks = coreTasks.length + srTasks.length;
  const doneTasks =
    coreTasks.filter((c) => state.completed[c.task.id]).length +
    srTasks.filter((s) => state.completed[s.task.id]).length;
  const allDone = totalTasks > 0 && doneTasks === totalTasks;
  const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const renderMainTask = ({ task }: { task: CoreTask }) => {
    const done = Boolean(state.completed[task.id]);
    const extraFocus = isHardLectureTask(task);

    return (
      <button
        key={task.id}
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => toggleComplete(task.id)}
        className={`flex min-h-[64px] w-full items-start gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors active:scale-[0.99] sm:px-5 ${
          done
            ? 'border-gray-100 bg-gray-50/70'
            : extraFocus
            ? 'border-violet-200 bg-violet-50/30 hover:bg-violet-50/55'
            : 'border-gray-200 bg-white hover:border-violet-200 hover:bg-violet-50/20'
        }`}
      >
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white'
          }`}
        >
          {done && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`text-base leading-snug sm:text-[17px] ${
                done ? 'text-gray-400 line-through' : 'font-medium text-gray-900'
              }`}
            >
              {friendlyTaskTitle(task)}
            </span>

            {extraFocus && !done && (
              <span className="shrink-0 rounded-full border border-violet-200 bg-violet-100 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                Extra focus
              </span>
            )}
          </span>
          <span
            className={`mt-0.5 block text-xs leading-snug sm:text-[13px] ${
              done ? 'text-gray-300' : 'text-gray-500'
            }`}
          >
            {friendlyTaskSubline(task)}
          </span>
        </span>
      </button>
    );
  };

  const renderReviewTask = ({ task }: { task: SrTask }) => {
    const done = Boolean(state.completed[task.id]);

    return (
      <button
        key={task.id}
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => toggleComplete(task.id)}
        className={`flex min-h-[60px] w-full items-start gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-colors active:scale-[0.99] sm:px-5 ${
          done
            ? 'border-gray-100 bg-gray-50/70'
            : 'border-gray-200 bg-white hover:border-violet-200 hover:bg-violet-50/20'
        }`}
      >
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white'
          }`}
        >
          {done && <Check className="h-3.5 w-3.5" strokeWidth={2.75} />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`text-base leading-snug ${
                done ? 'text-gray-400 line-through' : 'font-normal text-gray-900'
              }`}
            >
              {friendlyLectureLabel(task.lecture)}
            </span>

            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                done ? 'bg-gray-100 text-gray-400' : 'bg-violet-50 text-violet-600'
              }`}
            >
              {friendlyReviewLabel(task.interval_units)}
            </span>
          </span>
          <span
            className={`mt-0.5 block text-xs leading-snug sm:text-[13px] ${
              done ? 'text-gray-300' : 'text-gray-500'
            }`}
          >
            {friendlyReviewSubline(task)}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-6 sm:px-8 sm:py-12">
      <header className="flex min-h-[40px] items-center justify-between gap-4">
        <span className="text-sm font-medium tracking-tight text-gray-900">
          Neuro 80
        </span>

        {selectedDate !== defaultDate && (
          <button
            type="button"
            onClick={() => setSelectedDate(defaultDate)}
            className="min-h-[36px] rounded-full border border-violet-200 bg-violet-50 px-3.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-100"
          >
            Today
          </button>
        )}
      </header>

      <div className="mt-7 flex items-center justify-between gap-2 sm:mt-10">
        <button
          type="button"
          disabled={!prevDay}
          onClick={() => prevDay && setSelectedDate(prevDay)}
          aria-label="Previous day"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-25"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-2xl font-normal tracking-tight text-gray-900 sm:text-3xl">
            {formatDayHeader(day.date)}
          </h1>
          {!budget.isLockedHoliday && totalTasks > 0 && (
            <p className="mt-1 text-sm tabular-nums text-gray-400">
              {doneTasks} / {totalTasks}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={!nextDay}
          onClick={() => nextDay && setSelectedDate(nextDay)}
          aria-label="Next day"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-25"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {!budget.isLockedHoliday && totalTasks > 0 && (
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-violet-100/70">
          <div
            className="h-full rounded-full bg-violet-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      <section className="mt-7 flex-1 space-y-6 sm:mt-8">
        {budget.isLockedHoliday ? (
          <div className="holiday-stripe rounded-2xl border border-gray-200 px-6 py-14 text-center">
            <p className="text-lg font-normal text-gray-900">Day off</p>
            {nextDay && (
              <button
                type="button"
                onClick={() => setSelectedDate(nextDay)}
                className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-violet-200 bg-white px-5 text-sm font-medium text-violet-700 transition-colors hover:bg-violet-50"
              >
                Next day
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : totalTasks === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 px-6 py-14 text-center">
            <p className="text-base text-gray-500">Nothing today</p>
          </div>
        ) : (
          <>
            {coreTasks.length > 0 && (
              <div className="space-y-2.5">{coreTasks.map(renderMainTask)}</div>
            )}

            {srTasks.length > 0 && (
              <div>
                <h2 className="mb-2.5 px-1 text-[11px] font-medium uppercase tracking-wider text-gray-400">
                  Reviews
                </h2>
                <div className="space-y-2.5">{srTasks.map(renderReviewTask)}</div>
              </div>
            )}

            {allDone && (
              <div className="pt-4 text-center">
                <p className="text-sm font-medium text-violet-700">All done</p>
                {nextDay && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(nextDay)}
                    className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-violet-600 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-700"
                  >
                    Next day
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <footer className="mt-12 flex items-center justify-center pt-4">
        <Link
          href="/program"
          className="inline-flex min-h-[40px] items-center px-3 text-xs text-gray-300 transition-colors hover:text-violet-600"
        >
          Full plan
        </Link>
      </footer>
    </div>
  );
}
