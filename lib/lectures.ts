import { isLectureL12toL20, lectureNumber } from './format';
import { CoreTask, EffectiveDay, PersistedState, SrTask } from './types';

export type DerivedLectureStage = 'learn' | 'review' | 'done';

export interface ScheduledCorePart {
  task: CoreTask;
  date: string;
}

export interface ScheduledSrPass {
  task: SrTask;
  date: string;
}

export interface DerivedLecture {
  lecture: string;
  extraFocus: boolean;
  coreParts: ScheduledCorePart[];
  srPasses: ScheduledSrPass[];
  stage: DerivedLectureStage;
  nextCorePart: ScheduledCorePart | null;
  lastCompletedCorePart: ScheduledCorePart | null;
  remainingCoreCount: number;
  nextSrPass: ScheduledSrPass | null;
  lastCompletedSrPass: ScheduledSrPass | null;
  remainingSrCount: number;
  activeDate: string;
  isToday: boolean;
  isPastDay: boolean;
}

export function deriveLectures(
  effectiveDays: EffectiveDay[],
  state: PersistedState,
  todayDate: string
): DerivedLecture[] {
  const byLecture = new Map<
    string,
    { coreParts: ScheduledCorePart[]; srPasses: ScheduledSrPass[] }
  >();

  const ensure = (lecture: string) => {
    const existing = byLecture.get(lecture);
    if (existing) return existing;
    const created = { coreParts: [], srPasses: [] };
    byLecture.set(lecture, created);
    return created;
  };

  for (const entry of effectiveDays) {
    for (const { task } of entry.coreTasks) {
      if (task.category === 'lecture' && task.lecture) {
        ensure(task.lecture).coreParts.push({ task, date: entry.day.date });
      }
    }
    for (const { task } of entry.srTasks) {
      ensure(task.lecture).srPasses.push({ task, date: entry.day.date });
    }
  }

  const result: DerivedLecture[] = [];

  for (const [lecture, { coreParts, srPasses }] of byLecture.entries()) {
    coreParts.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return (a.task.part?.current ?? 0) - (b.task.part?.current ?? 0);
    });

    srPasses.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.task.interval_units - b.task.interval_units;
    });

    const uncheckedCore = coreParts.filter((p) => !state.completed[p.task.id]);
    const checkedCore = coreParts.filter((p) => Boolean(state.completed[p.task.id]));
    const uncheckedSr = srPasses.filter((p) => !state.completed[p.task.id]);
    const checkedSr = srPasses.filter((p) => Boolean(state.completed[p.task.id]));

    const nextCorePart = uncheckedCore[0] ?? null;
    const lastCompletedCorePart = checkedCore[checkedCore.length - 1] ?? null;
    const nextSrPass = uncheckedSr[0] ?? null;
    const lastCompletedSrPass = checkedSr[checkedSr.length - 1] ?? null;

    let stage: DerivedLectureStage;
    let activeDate = '';
    if (nextCorePart) {
      stage = 'learn';
      activeDate = nextCorePart.date;
    } else if (nextSrPass) {
      stage = 'review';
      activeDate = nextSrPass.date;
    } else {
      stage = 'done';
      activeDate =
        lastCompletedSrPass?.date ?? lastCompletedCorePart?.date ?? todayDate;
    }

    const isToday = stage !== 'done' && activeDate <= todayDate;
    const isPastDay = stage !== 'done' && activeDate < todayDate;

    result.push({
      lecture,
      extraFocus: isLectureL12toL20(lecture),
      coreParts,
      srPasses,
      stage,
      nextCorePart,
      lastCompletedCorePart,
      remainingCoreCount: uncheckedCore.length,
      nextSrPass,
      lastCompletedSrPass,
      remainingSrCount: uncheckedSr.length,
      activeDate,
      isToday,
      isPastDay,
    });
  }

  result.sort((a, b) => lectureNumber(a.lecture) - lectureNumber(b.lecture));
  return result;
}
