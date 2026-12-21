'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { LectureDeckView } from './LectureDeckView';
import {
  formatDayHeader,
  friendlyLectureLabel,
  friendlyReviewLabel,
  friendlyReviewSubline,
  friendlyTaskSubline,
  friendlyTaskTitle,
  isHardLectureTask,
  isLectureL12toL20,
} from '@/lib/format';
import { CalendarData, CoreTask, SrTask } from '@/lib/types';
import { useLocalToday } from '@/lib/useLocalToday';
import { useStudyState } from '@/lib/useStudyState';
import { buildEffectiveSchedule } from '@/lib/validators';

interface TodayViewProps {
  calendar: CalendarData;
}

type ViewMode = 'day' | 'lecture';

export function TodayView({ calendar }: TodayViewProps) {
  const { state, toggleComplete, setLectureStage } = useStudyState();
  const { deviceToday, resolvedToday } = useLocalToday(calendar);

  const [selectedDate, setSelectedDate] = useState<string>(
    calendar.days[0]?.date ?? '2026-12-21'
  );
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const manualPickRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('date');
    if (requested && calendar.days.some((d) => d.date === requested)) {
      manualPickRef.current = true;
      setSelectedDate(requested);
    }
    if (params.get('view') === 'lectures') {
      setViewMode('lecture');
    }
  }, [calendar.days]);

  useEffect(() => {
    if (!deviceToday || manualPickRef.current) return;
    setSelectedDate(resolvedToday);
  }, [deviceToday, resolvedToday]);

  const handleStepDate = (date: string) => {
    manualPickRef.current = date !== resolvedToday;
    setSelectedDate(date);
  };

  const handleJumpToday = () => {
    manualPickRef.current = false;
    setSelectedDate(resolvedToday);
  };

  const effectiveDays = useMemo(
    () => buildEffectiveSchedule(calendar, state),
    [calendar, state]
  );

  const lectureStats = useMemo(() => {
    const set = new Set<string>();
    for (const d of calendar.days) {
      for (const t of d.core_tasks) {
        if (t.category === 'lecture' && t.lecture) {
          set.add(t.lecture);
        }
      }
      for (const sr of d.sr_tasks) {
        set.add(sr.lecture);
      }
    }
    const list = [...set];
    let done = 0;
    let review = 0;
    for (const lec of list) {
      const stage = state.lectureStage?.[lec] ?? 'learn';
      if (stage === 'done') done += 1;
      else if (stage === 'review') review += 1;
    }
    const total = list.length;
    const pct = total ? Math.round(((review * 0.5 + done) / total) * 100) : 0;
    return { done, total, pct };
  }, [calendar, state.lectureStage]);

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
  const dayPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const activePct = viewMode === 'lecture' ? lectureStats.pct : dayPct;
  const showProgressBar =
    viewMode === 'lecture' || (!budget.isLockedHoliday && totalTasks > 0);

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
        className={`group flex min-h-[64px] w-full items-start gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all duration-150 active:scale-[0.99] sm:px-5 ${
          done
            ? 'border-gray-100 bg-gray-50/70 hover:border-gray-200'
            : extraFocus
            ? 'border-violet-200 bg-violet-50/30 hover:border-violet-300 hover:bg-violet-50/60'
            : 'border-gray-200 bg-white hover:border-violet-300 hover:bg-violet-50/25'
        }`}
      >
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white group-hover:border-violet-400'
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
    const extraFocus = isLectureL12toL20(task.lecture);

    return (
      <button
        key={task.id}
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => toggleComplete(task.id)}
        className={`group flex min-h-[60px] w-full items-start gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all duration-150 active:scale-[0.99] sm:px-5 ${
          done
            ? 'border-gray-100 bg-gray-50/70 hover:border-gray-200'
            : 'border-gray-200 bg-white hover:border-violet-300 hover:bg-violet-50/25'
        }`}
      >
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white group-hover:border-violet-400'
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

            {extraFocus && !done && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
            )}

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
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col overflow-x-clip px-4 py-6 sm:px-8 sm:py-12">
      <header className="flex min-h-[44px] items-center justify-between gap-3">
        <span className="shrink-0 whitespace-nowrap text-sm font-medium tracking-tight text-gray-900">
          Neuro 80
        </span>

        <div
          role="tablist"
          aria-label="Switch view"
          className="inline-flex shrink-0 rounded-full border border-gray-200 bg-gray-100/80 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'day'}
            onClick={() => setViewMode('day')}
            className={`min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
              viewMode === 'day'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            By day
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'lecture'}
            onClick={() => setViewMode('lecture')}
            className={`min-h-[34px] whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
              viewMode === 'lecture'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            By lecture
          </button>
        </div>
      </header>

      <div className="mt-7 flex min-h-[64px] items-center justify-between gap-2 sm:mt-10">
        {viewMode === 'day' ? (
          <button
            type="button"
            disabled={!prevDay}
            onClick={() => prevDay && handleStepDate(prevDay)}
            aria-label="Previous day"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition-all duration-150 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : (
          <div className="h-11 w-11 shrink-0" aria-hidden="true" />
        )}

        <div className="min-w-0 text-center">
          <h1 className="truncate text-2xl font-normal tracking-tight text-gray-900 sm:text-3xl">
            {viewMode === 'day' ? formatDayHeader(day.date) : 'All lectures'}
          </h1>
          <div className="mt-1 flex min-h-[22px] items-center justify-center gap-2">
            {viewMode === 'day' ? (
              <>
                {day.date === deviceToday && (
                  <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-medium text-violet-700">
                    Today
                  </span>
                )}
                {!budget.isLockedHoliday && totalTasks > 0 && (
                  <span className="text-sm tabular-nums text-gray-400">
                    {doneTasks} / {totalTasks}
                  </span>
                )}
                {deviceToday && selectedDate !== resolvedToday && (
                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 transition-colors hover:bg-violet-100"
                  >
                    Jump to today
                  </button>
                )}
              </>
            ) : (
              <span className="text-sm tabular-nums text-gray-400">
                {lectureStats.done} / {lectureStats.total}
              </span>
            )}
          </div>
        </div>

        {viewMode === 'day' ? (
          <button
            type="button"
            disabled={!nextDay}
            onClick={() => nextDay && handleStepDate(nextDay)}
            aria-label="Next day"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 text-gray-600 transition-all duration-150 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : (
          <div className="h-11 w-11 shrink-0" aria-hidden="true" />
        )}
      </div>

      <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-violet-100/70">
        {showProgressBar && (
          <div
            className="h-full rounded-full bg-violet-500 transition-all duration-300"
            style={{ width: `${activePct}%` }}
          />
        )}
      </div>

      {viewMode === 'lecture' ? (
        <LectureDeckView
          effectiveDays={effectiveDays}
          todayDate={resolvedToday}
          state={state}
          onSetStage={setLectureStage}
        />
      ) : (
        <section className="mt-7 flex-1 space-y-6 sm:mt-8">
          {budget.isLockedHoliday ? (
            <div className="holiday-stripe rounded-2xl border border-gray-200 px-6 py-14 text-center">
              <p className="text-lg font-normal text-gray-900">Day off</p>
              {nextDay && (
                <button
                  type="button"
                  onClick={() => handleStepDate(nextDay)}
                  className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-violet-200 bg-white px-5 text-sm font-medium text-violet-700 transition-all duration-150 hover:bg-violet-50 active:scale-[0.98]"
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
                      onClick={() => handleStepDate(nextDay)}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-violet-600 px-5 text-sm font-medium text-white transition-all duration-150 hover:bg-violet-700 active:scale-[0.98]"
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
      )}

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
