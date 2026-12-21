import {
  WEEKS_12_CORE_CAP,
  WEEKS_12_SR_CAP,
  WEEKS_12_TOTAL_CAP,
  formatShortDate,
  friendlyLectureLabel,
  friendlyReviewLabel,
  friendlyTaskTitle,
  getCoreGroupKey,
  roundHours,
} from './format';
import {
  buildTaskIndex,
  getEffectiveMaxHours,
  isLockedHoliday,
  isWeeks12Weekday,
} from './validators';
import {
  CalendarData,
  CalendarDay,
  CoreTask,
  PersistedState,
  RescheduleMove,
  RescheduleResult,
  ScheduledTask,
} from './types';

const EPS = 1e-6;

function canFitOnDay(
  day: CalendarDay,
  metaHolidays: string[] | undefined,
  kind: 'core' | 'sr',
  hours: number,
  currentCore: number,
  currentSr: number
): boolean {
  if (isLockedHoliday(day, metaHolidays)) return false;

  const nextCore = roundHours(currentCore + (kind === 'core' ? hours : 0));
  const nextSr = roundHours(currentSr + (kind === 'sr' ? hours : 0));
  const nextTotal = roundHours(nextCore + nextSr);
  const maxHours = getEffectiveMaxHours(day, metaHolidays);

  if (nextTotal > maxHours + EPS) return false;

  if (isWeeks12Weekday(day)) {
    if (nextCore > WEEKS_12_CORE_CAP + EPS) return false;
    if (nextSr > WEEKS_12_SR_CAP + EPS) return false;
    if (nextTotal > WEEKS_12_TOTAL_CAP + EPS) return false;
  }

  return true;
}

function computeLoadsByDate(
  calendar: CalendarData,
  reschedules: Record<string, string>
): Map<string, { core: number; sr: number }> {
  const loads = new Map<string, { core: number; sr: number }>();
  for (const day of calendar.days) {
    loads.set(day.date, { core: 0, sr: 0 });
  }

  for (const day of calendar.days) {
    for (const task of day.core_tasks) {
      const requested = reschedules[task.id];
      const date = requested && loads.has(requested) ? requested : day.date;
      loads.get(date)!.core = roundHours(loads.get(date)!.core + task.estimated_hours);
    }
    for (const task of day.sr_tasks) {
      const requested = reschedules[task.id];
      const date = requested && loads.has(requested) ? requested : day.date;
      loads.get(date)!.sr = roundHours(loads.get(date)!.sr + task.estimated_hours);
    }
  }

  return loads;
}

function getOrderedSiblings(
  index: Map<string, ScheduledTask>,
  task: CoreTask
): Array<{ task: CoreTask; originalDate: string }> {
  const groupKey = getCoreGroupKey(task);
  const siblings: Array<{ task: CoreTask; originalDate: string }> = [];

  for (const item of index.values()) {
    if (item.kind === 'core' && getCoreGroupKey(item.task) === groupKey) {
      siblings.push({ task: item.task, originalDate: item.originalDate });
    }
  }

  siblings.sort((a, b) => (a.task.part?.current ?? 0) - (b.task.part?.current ?? 0));
  return siblings;
}

export function rescheduleToNextOpenSlot(
  calendar: CalendarData,
  state: PersistedState,
  taskId: string
): RescheduleResult {
  const metaHolidays = calendar.meta?.excluded_holidays;
  const index = buildTaskIndex(calendar);
  const entry = index.get(taskId);
  if (!entry) {
    return { ok: false, reason: 'Could not find that item.' };
  }

  const nextReschedules = { ...state.reschedules };
  const currentDateOf = (id: string) => nextReschedules[id] ?? index.get(id)!.originalDate;

  const currentDate = currentDateOf(taskId);
  const loads = computeLoadsByDate(calendar, nextReschedules);

  const findSlotAfter = (
    afterDate: string,
    kind: 'core' | 'sr',
    hours: number
  ): string | null => {
    for (const day of calendar.days) {
      if (day.date <= afterDate) continue;
      const load = loads.get(day.date)!;
      if (canFitOnDay(day, metaHolidays, kind, hours, load.core, load.sr)) {
        return day.date;
      }
    }
    return null;
  };

  const applyMove = (
    id: string,
    kind: 'core' | 'sr',
    hours: number,
    fromDate: string,
    toDate: string
  ) => {
    const fromLoad = loads.get(fromDate)!;
    if (kind === 'core') {
      fromLoad.core = roundHours(Math.max(0, fromLoad.core - hours));
      loads.get(toDate)!.core = roundHours(loads.get(toDate)!.core + hours);
    } else {
      fromLoad.sr = roundHours(Math.max(0, fromLoad.sr - hours));
      loads.get(toDate)!.sr = roundHours(loads.get(toDate)!.sr + hours);
    }
    const orig = index.get(id)!.originalDate;
    if (toDate === orig) {
      delete nextReschedules[id];
    } else {
      nextReschedules[id] = toDate;
    }
  };

  if (entry.kind === 'sr') {
    const srLabel = `${friendlyLectureLabel(entry.task.lecture)} (${friendlyReviewLabel(entry.task.interval_units)})`;
    const slot = findSlotAfter(currentDate, 'sr', entry.task.estimated_hours);
    if (!slot) {
      return {
        ok: false,
        reason: `No open day left has room for ${srLabel} without going over your daily time limit.`,
      };
    }
    applyMove(taskId, 'sr', entry.task.estimated_hours, currentDate, slot);
    return {
      ok: true,
      nextReschedules,
      moves: [
        {
          taskId,
          label: srLabel,
          fromDate: currentDate,
          toDate: slot,
        },
      ],
    };
  }

  const task = entry.task;
  const taskLabel = friendlyTaskTitle(task);
  const targetSlot = findSlotAfter(currentDate, 'core', task.estimated_hours);
  if (!targetSlot) {
    return {
      ok: false,
      reason: `No open day left has room for ${taskLabel} without going over your daily time limit.`,
    };
  }

  const moves: RescheduleMove[] = [];
  applyMove(task.id, 'core', task.estimated_hours, currentDate, targetSlot);
  moves.push({
    taskId: task.id,
    label: taskLabel,
    fromDate: currentDate,
    toDate: targetSlot,
  });

  if (task.part && task.part.total > 1) {
    const siblings = getOrderedSiblings(index, task);
    const laterParts = siblings.filter(
      (s) => (s.task.part?.current ?? 0) > task.part!.current
    );

    let prevDate = targetSlot;
    for (const partItem of laterParts) {
      const partCurrentDate = currentDateOf(partItem.task.id);
      if (partCurrentDate <= prevDate) {
        const partLabel = friendlyTaskTitle(partItem.task);
        const cascadeSlot = findSlotAfter(
          prevDate,
          'core',
          partItem.task.estimated_hours
        );
        if (!cascadeSlot) {
          return {
            ok: false,
            reason: `Moving ${taskLabel} to ${formatShortDate(targetSlot)} leaves no open day after it for ${partLabel}.`,
          };
        }
        applyMove(
          partItem.task.id,
          'core',
          partItem.task.estimated_hours,
          partCurrentDate,
          cascadeSlot
        );
        moves.push({
          taskId: partItem.task.id,
          label: partLabel,
          fromDate: partCurrentDate,
          toDate: cascadeSlot,
        });
        prevDate = cascadeSlot;
      } else {
        prevDate = partCurrentDate;
      }
    }
  }

  return { ok: true, nextReschedules, moves };
}
