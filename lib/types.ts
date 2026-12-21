export type DayType = 'weekday' | 'weekend' | 'holiday';

export type TaskCategory = 'lecture' | 'pset' | 'exam' | 'review';

export type Difficulty = 'standard' | 'hard';

export interface TaskPart {
  current: number;
  total: number;
}

export interface CoreTask {
  id: string;
  title: string;
  lecture?: string;
  category: TaskCategory;
  difficulty: Difficulty;
  part?: TaskPart;
  estimated_hours: number;
}

export interface SrTask {
  id: string;
  lecture: string;
  interval_units: 1 | 3 | 7;
  estimated_hours: number;
}

export interface CalendarDay {
  date: string;
  day_of_week?: string;
  day_type: DayType;
  max_hours: number;
  unit: string;
  core_tasks: CoreTask[];
  sr_tasks: SrTask[];
  notes: string;
}

export interface CalendarMeta {
  title: string;
  start_date: string;
  end_date: string;
  excluded_holidays?: string[];
  rules?: {
    global_max_hours_per_day?: number;
    weeks_1_2_weekday_max_core_hours?: number;
    weeks_1_2_weekday_max_sr_hours?: number;
    weeks_1_2_weekday_max_total_hours?: number;
    spaced_repetition_intervals_units?: number[];
    hard_lectures?: string[];
    shadowing_schedule?: string;
  };
  units?: Array<{
    unit: string;
    lectures: string[];
    pset: string;
  }>;
}

export interface CalendarData {
  meta?: CalendarMeta;
  days: CalendarDay[];
}

export type LectureStage = 'learn' | 'review' | 'done';

export interface PersistedState {
  completed: Record<string, boolean>;
  loggedHours: Record<string, number>;
  reschedules: Record<string, string>;
  lectureStage?: Record<string, LectureStage>;
  updatedAt?: number;
}

export type ScheduledTask =
  | {
      kind: 'core';
      task: CoreTask;
      originalDate: string;
      currentDate: string;
    }
  | {
      kind: 'sr';
      task: SrTask;
      originalDate: string;
      currentDate: string;
    };

export type CapacityLevel = 'ok' | 'amber' | 'over';

export interface DayBudget {
  date: string;
  coreHours: number;
  srHours: number;
  estimatedHours: number;
  loggedHours: number;
  maxHours: number;
  isLockedHoliday: boolean;
  isWeeks12Weekday: boolean;
  exceedsGlobalCap: boolean;
  exceedsWeeks12Cap: boolean;
  exceedsDayMax: boolean;
  capacityLevel: CapacityLevel;
  violations: string[];
}

export interface EffectiveDay {
  day: CalendarDay;
  coreTasks: Array<{ task: CoreTask; originalDate: string }>;
  srTasks: Array<{ task: SrTask; originalDate: string }>;
  budget: DayBudget;
}

export interface KpiSummary {
  overallCompleted: number;
  overallTotal: number;
  overallPercent: number;
  lecturesReviewed: number;
  lecturesTotal: number;
  psetsCompleted: number;
  psetsTotal: number;
  examsCompleted: number;
  examsTotal: number;
  srCompleted: number;
  srTotal: number;
  srAdherencePercent: number;
  flaggedDays: DayBudget[];
  totalEstimatedHours: number;
  totalLoggedHours: number;
}

export interface RescheduleMove {
  taskId: string;
  label: string;
  fromDate: string;
  toDate: string;
}

export type RescheduleResult =
  | {
      ok: true;
      nextReschedules: Record<string, string>;
      moves: RescheduleMove[];
    }
  | {
      ok: false;
      reason: string;
    };
