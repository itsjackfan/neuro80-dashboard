'use client';

import { ArrowUpRight, Check } from 'lucide-react';
import {
  formatShortDate,
  friendlyLectureLabel,
  isLectureL12toL20,
  lectureNumber,
} from '@/lib/format';
import { CalendarData, EffectiveDay, PersistedState, SrTask } from '@/lib/types';

interface SrMatrixProps {
  calendar: CalendarData;
  effectiveDays: EffectiveDay[];
  todayDate: string | null;
  state: PersistedState;
  onToggleComplete: (taskId: string) => void;
  onSelectDate: (date: string) => void;
}

const INTERVALS: Array<{ units: 1 | 3 | 7; label: string }> = [
  { units: 1, label: '1st' },
  { units: 3, label: '2nd' },
  { units: 7, label: '3rd' },
];

export function SrMatrix({
  calendar,
  effectiveDays,
  todayDate,
  state,
  onToggleComplete,
  onSelectDate,
}: SrMatrixProps) {
  const lectureTaskIds = new Map<string, string[]>();
  for (const day of calendar.days) {
    for (const task of day.core_tasks) {
      if (task.category === 'lecture' && task.lecture) {
        const list = lectureTaskIds.get(task.lecture) ?? [];
        list.push(task.id);
        lectureTaskIds.set(task.lecture, list);
      }
    }
  }

  const srLookup = new Map<string, { task: SrTask; date: string }>();
  for (const entry of effectiveDays) {
    for (const { task } of entry.srTasks) {
      srLookup.set(`${task.lecture}-${task.interval_units}`, {
        task,
        date: entry.day.date,
      });
    }
  }

  const lectures = [...lectureTaskIds.keys()].sort(
    (a, b) => lectureNumber(a) - lectureNumber(b)
  );

  return (
    <section aria-label="Reviews">
      <h2 className="mb-2 text-sm font-medium text-gray-900">Reviews</h2>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[520px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50/70 text-[11px] font-medium text-gray-500">
              <th className="sticky left-0 z-10 bg-gray-50 px-4 py-2.5">
                Lecture
              </th>
              <th className="px-3 py-2.5">Done</th>
              {INTERVALS.map((col) => (
                <th key={col.units} className="px-3 py-2.5">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {lectures.map((lecture) => {
              const partIds = lectureTaskIds.get(lecture) ?? [];
              const doneParts = partIds.filter((id) => state.completed[id]).length;
              const allCoreDone = partIds.length > 0 && doneParts === partIds.length;
              const extraFocus = isLectureL12toL20(lecture);

              return (
                <tr key={lecture} className="group transition-colors hover:bg-gray-50/60">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2.5 group-hover:bg-gray-50">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <span className="font-medium text-gray-900">
                        {friendlyLectureLabel(lecture)}
                      </span>
                      {extraFocus && (
                        <span className="h-2 w-2 rounded-full bg-violet-400" />
                      )}
                    </div>
                  </td>

                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {allCoreDone ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-violet-700">
                        <Check className="h-3 w-3" strokeWidth={2.75} />
                      </span>
                    ) : (
                      <span className="text-[11px] tabular-nums text-gray-400">
                        {partIds.length > 1 ? `${doneParts}/${partIds.length}` : '—'}
                      </span>
                    )}
                  </td>

                  {INTERVALS.map((col) => {
                    const hit = srLookup.get(`${lecture}-${col.units}`);
                    if (!hit) {
                      return (
                        <td
                          key={col.units}
                          className="px-3 py-2.5 text-[11px] text-gray-300"
                        >
                          —
                        </td>
                      );
                    }

                    const done = Boolean(state.completed[hit.task.id]);
                    const isToday = hit.date === todayDate;
                    const isPast = Boolean(todayDate && hit.date < todayDate && !done);

                    return (
                      <td key={col.units} className="px-3 py-1.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleComplete(hit.task.id)}
                            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[11px] tabular-nums transition-colors ${
                              done
                                ? 'border-violet-300 bg-violet-100/80 font-medium text-violet-800'
                                : isToday
                                ? 'border-violet-400 bg-violet-50 font-medium text-violet-800 ring-1 ring-violet-300'
                                : isPast
                                ? 'border-violet-200 bg-violet-50/50 text-violet-700 hover:border-violet-300'
                                : 'border-gray-200 bg-white text-gray-700 hover:border-violet-300 hover:bg-violet-50'
                            }`}
                          >
                            <span
                              className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border ${
                                done
                                  ? 'border-violet-500 bg-violet-500 text-white'
                                  : 'border-gray-300 bg-white'
                              }`}
                            >
                              {done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                            </span>
                            {formatShortDate(hit.date)}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSelectDate(hit.date);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            aria-label={`Show ${formatShortDate(hit.date)}`}
                            className="hidden h-8 w-8 items-center justify-center rounded-full text-gray-300 transition-colors hover:bg-violet-50 hover:text-violet-600 md:inline-flex"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
