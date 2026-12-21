import { roundHours } from './format';
import { LectureStage, PersistedState } from './types';

export function sanitizeImportedState(raw: unknown): PersistedState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate =
    'state' in raw && raw.state && typeof raw.state === 'object'
      ? (raw.state as Record<string, unknown>)
      : (raw as Record<string, unknown>);

  const completed: Record<string, boolean> = {};
  if (candidate.completed && typeof candidate.completed === 'object') {
    for (const [k, v] of Object.entries(candidate.completed)) {
      if (typeof v === 'boolean') completed[k] = v;
    }
  }

  const loggedHours: Record<string, number> = {};
  if (candidate.loggedHours && typeof candidate.loggedHours === 'object') {
    for (const [k, v] of Object.entries(candidate.loggedHours)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        loggedHours[k] = roundHours(v);
      }
    }
  }

  const reschedules: Record<string, string> = {};
  if (candidate.reschedules && typeof candidate.reschedules === 'object') {
    for (const [k, v] of Object.entries(candidate.reschedules)) {
      if (typeof v === 'string') reschedules[k] = v;
    }
  }

  const lectureStage: Record<string, LectureStage> = {};
  if (candidate.lectureStage && typeof candidate.lectureStage === 'object') {
    for (const [k, v] of Object.entries(candidate.lectureStage)) {
      if (v === 'learn' || v === 'review' || v === 'done') {
        lectureStage[k] = v;
      }
    }
  }

  const updatedAt =
    typeof candidate.updatedAt === 'number' &&
    Number.isFinite(candidate.updatedAt)
      ? candidate.updatedAt
      : undefined;

  return { completed, loggedHours, reschedules, lectureStage, updatedAt };
}

export function hasAnyProgress(state: PersistedState): boolean {
  return (
    Object.values(state.completed).some(Boolean) ||
    Object.values(state.loggedHours).some((v) => v > 0) ||
    Object.keys(state.reschedules).length > 0 ||
    Object.keys(state.lectureStage ?? {}).length > 0
  );
}
