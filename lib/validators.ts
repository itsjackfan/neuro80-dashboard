import {
  GLOBAL_HARD_CAP,
  LOCKED_HOLIDAY_DATES,
  WEEKS_12_CORE_CAP,
  WEEKS_12_END,
  WEEKS_12_SR_CAP,
  WEEKS_12_START,
  WEEKS_12_TOTAL_CAP,
  formatHours,
  getCoreGroupKey,
  roundHours,
} from './format';
import {
  CalendarData,
  CalendarDay,
  CapacityLevel,
  DayBudget,
  EffectiveDay,
  KpiSummary,
  PersistedState,
  ScheduledTask,
} from './types';

export const EMPTY_STATE: PersistedState = {
  completed: {},
  loggedHours: {},
  reschedules: {},
};

const EPS = 1e-6;

export function isLockedHoliday(day: CalendarDay, metaHolidays?: string[]): boolean {
  if (day.day_type === 'holiday') return true;
  if (LOCKED_HOLIDAY_DATES.has(day.date)) return true;
  return metaHolidays?.includes(day.date) ?? false;
}

export function isWeeks12Weekday(day: CalendarDay): boolean {
  return (
    day.day_type === 'weekday' &&
    day.date >= WEEKS_12_START &&
    day.date <= WEEKS_12_END
  );
}

export function getEffectiveMaxHours(day: CalendarDay, metaHolidays?: string[]): number {
  if (isLockedHoliday(day, metaHolidays)) return 0;
  const baseCap = Math.min(day.max_hours, GLOBAL_HARD_CAP);
  if (isWeeks12Weekday(day)) {
    return Math.min(baseCap, WEEKS_12_TOTAL_CAP);
  }
  return baseCap;
}

export function buildTaskIndex(calendar: CalendarData): Map<string, ScheduledTask> {
  const index = new Map<string, ScheduledTask>();
  for (const day of calendar.days) {
    for (const task of day.core_tasks) {
      index.set(task.id, {
        kind: 'core',
        task,
        originalDate: day.date,
        currentDate: day.date,
      });
    }
    for (const task of day.sr_tasks) {
      index.set(task.id, {
        kind: 'sr',
        task,
        originalDate: day.date,
        currentDate: day.date,
      });
    }
  }
  return index;
}

export function buildEffectiveSchedule(
  calendar: CalendarData,
  state: PersistedState
): EffectiveDay[] {
  const metaHolidays = calendar.meta?.excluded_holidays;
  const dayByDate = new Map<string, EffectiveDay>();

  for (const day of calendar.days) {
    dayByDate.set(day.date, {
      day,
      coreTasks: [],
      srTasks: [],
      budget: {
        date: day.date,
        coreHours: 0,
        srHours: 0,
        estimatedHours: 0,
        loggedHours: 0,
        maxHours: getEffectiveMaxHours(day, metaHolidays),
        isLockedHoliday: isLockedHoliday(day, metaHolidays),
        isWeeks12Weekday: isWeeks12Weekday(day),
        exceedsGlobalCap: false,
        exceedsWeeks12Cap: false,
        exceedsDayMax: false,
        capacityLevel: 'ok',
        violations: [],
      },
    });
  }

  for (const day of calendar.days) {
    for (const task of day.core_tasks) {
      const requested = state.reschedules[task.id];
      const target = requested && dayByDate.has(requested) ? requested : day.date;
      dayByDate.get(target)!.coreTasks.push({ task, originalDate: day.date });
    }
    for (const task of day.sr_tasks) {
      const requested = state.reschedules[task.id];
      const target = requested && dayByDate.has(requested) ? requested : day.date;
      dayByDate.get(target)!.srTasks.push({ task, originalDate: day.date });
    }
  }

  const ordered = calendar.days.map((d) => dayByDate.get(d.date)!);

  for (const entry of ordered) {
    const coreHours = roundHours(
      entry.coreTasks.reduce((sum, item) => sum + item.task.estimated_hours, 0)
    );
    const srHours = roundHours(
      entry.srTasks.reduce((sum, item) => sum + item.task.estimated_hours, 0)
    );
    const estimatedHours = roundHours(coreHours + srHours);
    const loggedHours = roundHours(
      entry.coreTasks.reduce(
        (sum, item) => sum + (state.loggedHours[item.task.id] ?? 0),
        0
      ) +
        entry.srTasks.reduce(
          (sum, item) => sum + (state.loggedHours[item.task.id] ?? 0),
          0
        )
    );

    const violations: string[] = [];
    const { isLockedHoliday: holiday, isWeeks12Weekday: w12, maxHours } = entry.budget;

    const exceedsGlobalCap = estimatedHours > GLOBAL_HARD_CAP + EPS;
    const exceedsDayMax = estimatedHours > maxHours + EPS;
    const exceedsWeeks12Cap =
      w12 &&
      (coreHours > WEEKS_12_CORE_CAP + EPS ||
        srHours > WEEKS_12_SR_CAP + EPS ||
        estimatedHours > WEEKS_12_TOTAL_CAP + EPS);

    if (holiday && estimatedHours > EPS) {
      violations.push(`This is a holiday, but ${formatHours(estimatedHours)} is planned.`);
    }
    if (exceedsGlobalCap) {
      violations.push(
        `Over the 4 hr daily limit (${formatHours(estimatedHours)} planned).`
      );
    }
    if (exceedsWeeks12Cap) {
      const parts: string[] = [];
      if (coreHours > WEEKS_12_CORE_CAP + EPS) {
        parts.push(`main study ${formatHours(coreHours)} is over 1 hr 30 min`);
      }
      if (srHours > WEEKS_12_SR_CAP + EPS) {
        parts.push(`quick review ${formatHours(srHours)} is over 30 min`);
      }
      if (estimatedHours > WEEKS_12_TOTAL_CAP + EPS) {
        parts.push(`total ${formatHours(estimatedHours)} is over 2 hrs`);
      }
      violations.push(`Over the 2 hr weekday limit (${parts.join(', ')}).`);
    }
    if (!holiday && !exceedsGlobalCap && !exceedsWeeks12Cap && exceedsDayMax) {
      violations.push(
        `Over this day's limit (${formatHours(estimatedHours)} of ${formatHours(maxHours)}).`
      );
    }

    let capacityLevel: CapacityLevel = 'ok';
    if (violations.length > 0) {
      capacityLevel = 'over';
    } else if (maxHours > 0) {
      const ratio = estimatedHours / maxHours;
      if (ratio >= 0.85 || maxHours - estimatedHours <= 0.25 + EPS) {
        capacityLevel = 'amber';
      }
    }

    entry.budget = {
      ...entry.budget,
      coreHours,
      srHours,
      estimatedHours,
      loggedHours,
      exceedsGlobalCap,
      exceedsWeeks12Cap,
      exceedsDayMax,
      capacityLevel,
      violations,
    };
  }

  return ordered;
}

export function computeKpis(
  calendar: CalendarData,
  effectiveDays: EffectiveDay[],
  state: PersistedState
): KpiSummary {
  const lectureGroups = new Map<string, string[]>();
  const psetGroups = new Map<string, string[]>();
  const examIds: string[] = [];
  const srIds: string[] = [];
  let overallTotal = 0;
  let overallCompleted = 0;

  for (const day of calendar.days) {
    for (const task of day.core_tasks) {
      overallTotal += 1;
      if (state.completed[task.id]) overallCompleted += 1;

      if (task.category === 'lecture') {
        const key = getCoreGroupKey(task);
        const list = lectureGroups.get(key) ?? [];
        list.push(task.id);
        lectureGroups.set(key, list);
      } else if (task.category === 'pset') {
        const key = getCoreGroupKey(task);
        const list = psetGroups.get(key) ?? [];
        list.push(task.id);
        psetGroups.set(key, list);
      } else if (task.category === 'exam') {
        examIds.push(task.id);
      }
    }

    for (const task of day.sr_tasks) {
      overallTotal += 1;
      srIds.push(task.id);
      if (state.completed[task.id]) overallCompleted += 1;
    }
  }

  const lecturesReviewed = [...lectureGroups.values()].filter((ids) =>
    ids.every((id) => Boolean(state.completed[id]))
  ).length;
  const psetsCompleted = [...psetGroups.values()].filter((ids) =>
    ids.every((id) => Boolean(state.completed[id]))
  ).length;
  const examsCompleted = examIds.filter((id) => Boolean(state.completed[id])).length;
  const srCompleted = srIds.filter((id) => Boolean(state.completed[id])).length;

  const flaggedDays: DayBudget[] = effectiveDays
    .map((entry) => entry.budget)
    .filter((b) => b.violations.length > 0);

  const totalEstimatedHours = roundHours(
    effectiveDays.reduce((sum, entry) => sum + entry.budget.estimatedHours, 0)
  );
  const totalLoggedHours = roundHours(
    effectiveDays.reduce((sum, entry) => sum + entry.budget.loggedHours, 0)
  );

  return {
    overallCompleted,
    overallTotal,
    overallPercent: overallTotal ? Math.round((overallCompleted / overallTotal) * 100) : 0,
    lecturesReviewed,
    lecturesTotal: lectureGroups.size,
    psetsCompleted,
    psetsTotal: psetGroups.size,
    examsCompleted,
    examsTotal: examIds.length,
    srCompleted,
    srTotal: srIds.length,
    srAdherencePercent: srIds.length ? Math.round((srCompleted / srIds.length) * 100) : 0,
    flaggedDays,
    totalEstimatedHours,
    totalLoggedHours,
  };
}
