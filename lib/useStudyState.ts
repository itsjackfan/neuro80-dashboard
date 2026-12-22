'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { roundHours } from './format';
import { hasAnyProgress, sanitizeImportedState } from './sanitizeState';
import { LectureStage, PersistedState } from './types';
import { EMPTY_STATE } from './validators';

export { sanitizeImportedState } from './sanitizeState';

const STORAGE_KEY = 'neuro80-dashboard-state-v1';
const PUSH_DEBOUNCE_MS = 250;

export function useStudyState() {
  const [state, setStateRaw] = useState<PersistedState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);
  const stateRef = useRef<PersistedState>(EMPTY_STATE);
  const pushTimerRef = useRef<number | null>(null);
  const remoteConfiguredRef = useRef<boolean | null>(null);

  const persistLocal = (next: PersistedState) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const pushRemote = useCallback((next: PersistedState) => {
    if (remoteConfiguredRef.current === false) return;
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(async () => {
      pushTimerRef.current = null;
      try {
        const res = await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { configured?: boolean };
        if (data.configured === false) {
          remoteConfiguredRef.current = false;
        }
      } catch {
        // Stay working offline; localStorage already has the latest copy
      }
    }, PUSH_DEBOUNCE_MS);
  }, []);

  const pullRemote = useCallback(async () => {
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured?: boolean;
        state?: unknown;
      };
      remoteConfiguredRef.current = Boolean(data.configured);
      if (!data.configured) return;

      const remote = sanitizeImportedState(data.state);
      const local = stateRef.current;
      const localTs = local.updatedAt ?? 0;
      const remoteTs = remote?.updatedAt ?? 0;

      if (remote && (remoteTs > localTs || (!localTs && hasAnyProgress(remote)))) {
        stateRef.current = remote;
        setStateRaw(remote);
        persistLocal(remote);
      } else if (
        (localTs > remoteTs && localTs > 0) ||
        (!remote && hasAnyProgress(local))
      ) {
        const stamped: PersistedState = {
          ...local,
          updatedAt: local.updatedAt ?? Date.now(),
        };
        stateRef.current = stamped;
        persistLocal(stamped);
        pushRemote(stamped);
      }
    } catch {
      // Offline or local dev without network
    }
  }, [pushRemote]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = sanitizeImportedState(JSON.parse(saved));
        if (parsed) {
          stateRef.current = parsed;
          setStateRaw(parsed);
        }
      }
    } catch {
      // Ignore unreadable localStorage entries
    }
    setHydrated(true);
    void pullRemote();
  }, [pullRemote]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullRemote();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [pullRemote]);

  const commit = useCallback(
    (updater: (prev: PersistedState) => PersistedState) => {
      const next: PersistedState = {
        ...updater(stateRef.current),
        updatedAt: Date.now(),
      };
      stateRef.current = next;
      setStateRaw(next);
      persistLocal(next);
      pushRemote(next);
    },
    [pushRemote]
  );

  const setState = useCallback(
    (next: PersistedState) => {
      commit(() => next);
    },
    [commit]
  );

  const toggleComplete = useCallback(
    (taskId: string) => {
      commit((prev) => ({
        ...prev,
        completed: {
          ...prev.completed,
          [taskId]: !prev.completed[taskId],
        },
      }));
    },
    [commit]
  );

  const setTaskCompleted = useCallback(
    (taskId: string, done: boolean) => {
      commit((prev) => ({
        ...prev,
        completed: {
          ...prev.completed,
          [taskId]: done,
        },
      }));
    },
    [commit]
  );

  const addTime = useCallback(
    (taskId: string, deltaHours: number) => {
      commit((prev) => {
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
    },
    [commit]
  );

  const setReschedules = useCallback(
    (nextReschedules: Record<string, string>) => {
      commit((prev) => ({ ...prev, reschedules: nextReschedules }));
    },
    [commit]
  );

  const revertReschedule = useCallback(
    (taskId: string) => {
      commit((prev) => {
        const nextReschedules = { ...prev.reschedules };
        delete nextReschedules[taskId];
        return { ...prev, reschedules: nextReschedules };
      });
    },
    [commit]
  );

  const setLectureStage = useCallback(
    (lecture: string, stage: LectureStage) => {
      commit((prev) => ({
        ...prev,
        lectureStage: {
          ...(prev.lectureStage ?? {}),
          [lecture]: stage,
        },
      }));
    },
    [commit]
  );

  const resetAll = useCallback(() => {
    commit(() => ({
      ...EMPTY_STATE,
      lectureStage: {},
    }));
  }, [commit]);

  return {
    state,
    hydrated,
    setState,
    toggleComplete,
    setTaskCompleted,
    addTime,
    setReschedules,
    revertReschedule,
    setLectureStage,
    resetAll,
  };
}
