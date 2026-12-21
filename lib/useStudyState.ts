'use client';

import { useEffect, useState } from 'react';
import { roundHours } from './format';
import { PersistedState } from './types';
import { EMPTY_STATE } from './validators';

const STORAGE_KEY = 'neuro80-dashboard-state-v1';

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

  return { completed, loggedHours, reschedules };
}

export function useStudyState() {
  const [state, setState] = useState<PersistedState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = sanitizeImportedState(JSON.parse(saved));
        if (parsed) setState(parsed);
      }
    } catch {
      // Ignore unreadable localStorage entries
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  const toggleComplete = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      completed: {
        ...prev.completed,
        [taskId]: !prev.completed[taskId],
      },
    }));
  };

  const addTime = (taskId: string, deltaHours: number) => {
    setState((prev) => {
      const current = prev.loggedHours[taskId] ?? 0;
      const next = roundHours(Math.max(0, current + deltaHours));
      return {
        ...prev,
        loggedHours: {
          ...prev.loggedHours,
          [taskId]: next,
        },
      };
    });
  };

  const setReschedules = (nextReschedules: Record<string, string>) => {
    setState((prev) => ({ ...prev, reschedules: nextReschedules }));
  };

  const revertReschedule = (taskId: string) => {
    setState((prev) => {
      const nextReschedules = { ...prev.reschedules };
      delete nextReschedules[taskId];
      return { ...prev, reschedules: nextReschedules };
    });
  };

  const resetAll = () => {
    setState(EMPTY_STATE);
  };

  return {
    state,
    hydrated,
    setState,
    toggleComplete,
    addTime,
    setReschedules,
    revertReschedule,
    resetAll,
  };
}
