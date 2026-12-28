'use client';

import Link from 'next/link';
import { Check, ChevronRight, Lock } from 'lucide-react';
import {
  formatDayHeader,
  formatDayNumber,
  formatMonthShort,
  getIsoWeekdayIndex,
  getShortTaskLabel,
  isHardLectureTask,
} from '@/lib/format';
import { EffectiveDay, PersistedState } from '@/lib/types';

interface CalendarGridProps {
  days: EffectiveDay[];
  selectedDate: string;
  todayDate: string | null;
  state: PersistedState;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarGrid({
  days,
  selectedDate,
  todayDate,
  state,
  onSelectDate,
}: CalendarGridProps) {
  const firstOffset = days.length ? getIsoWeekdayIndex(days[0].day.date) : 0;
  const cells: Array<EffectiveDay | null> = [
    ...Array.from({ length: firstOffset }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return (
    <section aria-label="Schedule">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-gray-900">Calendar</h2>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-gray-400">
          <span className="h-2 w-2 rounded-full bg-violet-400" />
          Extra focus
        </span>
      </div>

      {/* iPhone / compact mobile list */}
      <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white md:hidden">
        {days.map(({ day, coreTasks, srTasks, budget }) => {
          const isToday = day.date === todayDate;
          const totalTasks = coreTasks.length + srTasks.length;
          const doneTasks =
            coreTasks.filter((c) => state.completed[c.task.id]).length +
            srTasks.filter((s) => state.completed[s.task.id]).length;
          const allDone = totalTasks > 0 && doneTasks === totalTasks;
          const hasExtraFocus = coreTasks.some((c) => isHardLectureTask(c.task));

          if (budget.isLockedHoliday) {
            return (
              <div
                key={day.date}
                className={`holiday-stripe flex min-h-[52px] items-center justify-between px-4 py-3 text-sm ${
                  isToday ? 'ring-1 ring-inset ring-violet-300' : ''
                } text-gray-400`}
              >
                <div className="flex items-center gap-2">
                  <span>{formatDayHeader(day.date)}</span>
                  {isToday && (
                    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                      Today
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-xs">
                  <Lock className="h-3 w-3" />
                  Day off
                </span>
              </div>
            );
          }

          return (
            <Link
              key={day.date}
              href={`/?date=${day.date}`}
              className={`flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors active:bg-violet-50/60 ${
                isToday ? 'bg-violet-50/45' : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-medium ${
                      isToday ? 'text-violet-800' : 'text-gray-900'
                    }`}
                  >
                    {formatDayHeader(day.date)}
                  </span>
                  {isToday && (
                    <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                      Today
                    </span>
                  )}
                  {hasExtraFocus && !allDone && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                  )}
                </div>
                <div className="mt-0.5 truncate text-xs text-gray-500">
                  {totalTasks === 0
                    ? day.unit === 'CATCHING UP'
                      ? 'CATCHING UP'
                      : 'Nothing scheduled'
                    : coreTasks.map((c) => getShortTaskLabel(c.task)).join(', ')}
                  {srTasks.length > 0 &&
                    `${coreTasks.length ? ' · ' : ''}${srTasks.length} ${
                      srTasks.length === 1 ? 'review' : 'reviews'
                    }`}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {allDone ? (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                ) : totalTasks > 0 ? (
                  <span className="text-xs tabular-nums text-gray-400">
                    {doneTasks}/{totalTasks}
                  </span>
                ) : null}
                <ChevronRight className="h-4 w-4 text-gray-300" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* iPad & Desktop calendar grid */}
      <div className="hidden overflow-hidden rounded-xl border border-gray-200 md:block">
        <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50/70">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="px-2.5 py-2 text-[11px] font-medium text-gray-500"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px bg-gray-200">
          {cells.map((entry, idx) => {
            if (!entry) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[112px] bg-gray-50/50"
                />
              );
            }

            const { day, coreTasks, srTasks, budget } = entry;
            const isSelected = day.date === selectedDate;
            const isToday = day.date === todayDate;
            const dayNum = formatDayNumber(day.date);
            const showMonth = idx === firstOffset || dayNum === 1;
            const totalTasks = coreTasks.length + srTasks.length;
            const doneTasks =
              coreTasks.filter((c) => state.completed[c.task.id]).length +
              srTasks.filter((s) => state.completed[s.task.id]).length;
            const srDone = srTasks.filter((s) => state.completed[s.task.id]).length;

            const cellSurface = budget.isLockedHoliday
              ? 'holiday-stripe'
              : isSelected
              ? 'bg-violet-50/60'
              : isToday
              ? 'bg-violet-50/35 hover:bg-violet-50/50'
              : 'bg-white hover:bg-violet-50/25';

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDate(day.date)}
                className={`relative flex min-h-[112px] flex-col justify-between p-2 text-left transition-colors focus:outline-none ${cellSurface} ${
                  isSelected
                    ? 'z-10 ring-2 ring-inset ring-violet-400'
                    : isToday
                    ? 'z-10 ring-1 ring-inset ring-violet-300'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-xs tabular-nums ${
                          isToday || isSelected
                            ? 'font-medium text-violet-700'
                            : budget.isLockedHoliday
                            ? 'text-gray-400'
                            : 'font-medium text-gray-900'
                        }`}
                      >
                        {showMonth ? `${formatMonthShort(day.date)} ${dayNum}` : dayNum}
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-violet-100 px-1.5 py-px text-[9px] font-medium text-violet-700">
                          Today
                        </span>
                      )}
                    </div>

                    {budget.isLockedHoliday ? (
                      <Lock className="h-3 w-3 shrink-0 text-gray-400" />
                    ) : totalTasks > 0 && doneTasks === totalTasks ? (
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                      </span>
                    ) : null}
                  </div>

                  {budget.isLockedHoliday ? (
                    <div className="mt-3 text-[11px] text-gray-400">Day off</div>
                  ) : totalTasks === 0 && day.unit === 'CATCHING UP' ? (
                    <div className="mt-3 text-[10px] font-medium tracking-wide text-violet-600">
                      CATCHING UP
                    </div>
                  ) : (
                    <div className="mt-1.5 space-y-1">
                      {coreTasks.map(({ task }) => {
                        const done = Boolean(state.completed[task.id]);
                        const extraFocus = isHardLectureTask(task);
                        return (
                          <div
                            key={task.id}
                            className={`flex items-center justify-between gap-1 rounded px-1.5 py-0.5 text-[10px] leading-tight ${
                              done
                                ? 'bg-gray-100/80 text-gray-400 line-through'
                                : extraFocus
                                ? 'bg-violet-50 text-gray-900'
                                : 'bg-gray-50 text-gray-700'
                            }`}
                          >
                            <span className="truncate">{getShortTaskLabel(task)}</span>
                            {extraFocus && !done && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                            )}
                          </div>
                        );
                      })}

                      {srTasks.length > 0 && (
                        <div
                          className={`flex items-center justify-between px-1.5 py-0.5 text-[10px] tabular-nums ${
                            srDone === srTasks.length
                              ? 'text-violet-400 line-through'
                              : 'text-gray-400'
                          }`}
                        >
                          <span>Reviews</span>
                          <span>
                            {srDone}/{srTasks.length}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!budget.isLockedHoliday && totalTasks > 0 && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-violet-400 transition-all duration-300"
                      style={{
                        width: `${Math.round((doneTasks / totalTasks) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
