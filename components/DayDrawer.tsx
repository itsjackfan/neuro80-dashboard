'use client';

import Link from 'next/link';
import { ArrowUpRight, Check, Lock } from 'lucide-react';
import {
  formatDayHeader,
  friendlyLectureLabel,
  friendlyReviewLabel,
  friendlyReviewSubline,
  friendlyTaskSubline,
  friendlyTaskTitle,
  isHardLectureTask,
} from '@/lib/format';
import { CoreTask, EffectiveDay, PersistedState, SrTask } from '@/lib/types';

interface DayDrawerProps {
  entry: EffectiveDay;
  todayDate: string | null;
  state: PersistedState;
  onToggleComplete: (taskId: string) => void;
}

export function DayDrawer({
  entry,
  todayDate,
  state,
  onToggleComplete,
}: DayDrawerProps) {
  const { day, coreTasks, srTasks, budget } = entry;
  const isToday = day.date === todayDate;

  const renderCoreTask = ({ task }: { task: CoreTask }) => {
    const done = Boolean(state.completed[task.id]);
    const extraFocus = isHardLectureTask(task);

    return (
      <button
        key={task.id}
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => onToggleComplete(task.id)}
        className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
          done
            ? 'border-gray-100 bg-gray-50/60'
            : extraFocus
            ? 'border-violet-200/80 bg-violet-50/20 hover:bg-violet-50/45'
            : 'border-gray-200 bg-white hover:border-violet-200'
        }`}
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white'
          }`}
        >
          {done && <Check className="h-3 w-3" strokeWidth={2.75} />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-sm leading-snug ${
                done ? 'text-gray-400 line-through' : 'font-medium text-gray-900'
              }`}
            >
              {friendlyTaskTitle(task)}
            </span>

            {extraFocus && !done && (
              <span className="shrink-0 rounded-full border border-violet-200 bg-violet-100 px-2 py-px text-[10px] font-medium text-violet-700">
                Extra focus
              </span>
            )}
          </span>
          <span
            className={`mt-0.5 block text-[11px] leading-snug ${
              done ? 'text-gray-300' : 'text-gray-500'
            }`}
          >
            {friendlyTaskSubline(task)}
          </span>
        </span>
      </button>
    );
  };

  const renderSrTask = ({ task }: { task: SrTask }) => {
    const done = Boolean(state.completed[task.id]);

    return (
      <button
        key={task.id}
        type="button"
        role="checkbox"
        aria-checked={done}
        onClick={() => onToggleComplete(task.id)}
        className={`flex min-h-[50px] w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
          done
            ? 'border-gray-100 bg-gray-50/60'
            : 'border-gray-200 bg-white hover:border-violet-200'
        }`}
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
            done
              ? 'border-violet-500 bg-violet-500 text-white'
              : 'border-gray-300 bg-white'
          }`}
        >
          {done && <Check className="h-3 w-3" strokeWidth={2.75} />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-sm leading-snug ${
                done ? 'text-gray-400 line-through' : 'text-gray-900'
              }`}
            >
              {friendlyLectureLabel(task.lecture)}
            </span>

            <span
              className={`shrink-0 rounded-full px-2 py-px text-[10px] font-medium ${
                done ? 'bg-gray-100 text-gray-400' : 'bg-violet-50 text-violet-700'
              }`}
            >
              {friendlyReviewLabel(task.interval_units)}
            </span>
          </span>
          <span
            className={`mt-0.5 block text-[11px] leading-snug ${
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
    <aside
      aria-label="Selected day"
      className="hidden rounded-xl border border-gray-200 bg-white p-4 md:block lg:sticky lg:top-6"
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-medium text-gray-900">
            {formatDayHeader(day.date)}
          </h2>
          {isToday && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
              Today
            </span>
          )}
        </div>

        <Link
          href={`/?date=${day.date}`}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-3 text-[11px] font-medium text-violet-700 transition-colors hover:bg-violet-100"
        >
          Open
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {budget.isLockedHoliday ? (
        <div className="holiday-stripe mt-4 rounded-lg border border-gray-200 px-4 py-8 text-center">
          <Lock className="mx-auto h-5 w-5 text-gray-400" />
          <p className="mt-2 text-sm text-gray-500">Day off</p>
        </div>
      ) : coreTasks.length === 0 && srTasks.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-gray-200 px-4 py-8 text-center">
          <p className="text-sm text-gray-500">
            {day.unit === 'CATCHING UP' ? 'CATCHING UP' : 'Nothing scheduled'}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {coreTasks.length > 0 && (
            <div className="space-y-2">{coreTasks.map(renderCoreTask)}</div>
          )}

          {srTasks.length > 0 && (
            <div>
              <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-gray-400">
                Reviews
              </h3>
              <div className="space-y-2">{srTasks.map(renderSrTask)}</div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
