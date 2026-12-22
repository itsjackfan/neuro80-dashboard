'use client';

import { PointerEvent, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatShortDate,
  friendlyLectureLabel,
  friendlyReviewLabel,
  friendlyReviewSubline,
  friendlyTaskSubline,
  lectureNumber,
} from '@/lib/format';
import { DerivedLecture, deriveLectures } from '@/lib/lectures';
import { EffectiveDay, PersistedState } from '@/lib/types';

interface LectureDeckViewProps {
  effectiveDays: EffectiveDay[];
  todayDate: string;
  state: PersistedState;
  onSetTaskCompleted: (taskId: string, done: boolean) => void;
}

const SWIPE_THRESHOLD = 88;
const EXIT_MS = 260;

interface SwipeDeckProps {
  title: string;
  cards: DerivedLecture[];
  mode: 'learn' | 'review';
  emptyLabel: string;
  todayDate: string;
  onAdvance: (card: DerivedLecture) => void;
  onMoveBack?: (card: DerivedLecture) => void;
}

function canGoBack(card: DerivedLecture): boolean {
  return Boolean(card.lastCompletedSrPass || card.lastCompletedCorePart);
}

function getActiveStepTaskId(card: DerivedLecture, mode: 'learn' | 'review'): string {
  if (mode === 'learn' && card.nextCorePart) {
    return card.nextCorePart.task.id;
  }
  if (mode === 'review' && card.nextSrPass) {
    return card.nextSrPass.task.id;
  }
  return card.lecture;
}

function SwipeDeck({
  title,
  cards,
  mode,
  emptyLabel,
  todayDate,
  onAdvance,
  onMoveBack,
}: SwipeDeckProps) {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitDir, setExitDir] = useState<'right' | 'left' | null>(null);
  const [exitingKey, setExitingKey] = useState<string | null>(null);
  const startXRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const top = cards[0];
  const peek1 = cards[1];
  const peek2 = cards[2];
  const topKey = top ? `${top.lecture}-${getActiveStepTaskId(top, mode)}` : '';
  const isExiting = Boolean(top && exitingKey === topKey);
  const allowBack = Boolean(top && onMoveBack && canGoBack(top));

  const triggerMove = (card: DerivedLecture, key: string, dir: 'right' | 'left') => {
    if (exitingKey) return;
    setIsDragging(false);
    setDragX(0);
    setExitDir(dir);
    setExitingKey(key);
    window.setTimeout(() => {
      if (dir === 'right') {
        onAdvance(card);
      } else if (onMoveBack) {
        onMoveBack(card);
      }
      setExitingKey(null);
      setExitDir(null);
    }, EXIT_MS);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!top || isExiting) return;
    if ((event.target as HTMLElement).closest('button')) return;
    startXRef.current = event.clientX;
    pointerIdRef.current = event.pointerId;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null || !top) return;
    const dx = event.clientX - startXRef.current;
    setDragX(allowBack ? dx : Math.max(-24, dx));
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !top) return;
    if (pointerIdRef.current !== null) {
      try {
        event.currentTarget.releasePointerCapture(pointerIdRef.current);
      } catch {
        // Ignore if capture already released
      }
    }
    const dx = dragX;
    startXRef.current = null;
    pointerIdRef.current = null;
    setIsDragging(false);

    if (dx >= SWIPE_THRESHOLD) {
      triggerMove(top, topKey, 'right');
    } else if (allowBack && dx <= -SWIPE_THRESHOLD) {
      triggerMove(top, topKey, 'left');
    } else {
      setDragX(0);
    }
  };

  const subline = (card: DerivedLecture) => {
    if (mode === 'learn' && card.nextCorePart) {
      return friendlyTaskSubline(card.nextCorePart.task);
    }
    if (mode === 'review' && card.nextSrPass) {
      return friendlyReviewSubline(card.nextSrPass.task);
    }
    return '';
  };

  const badgeLabel = (card: DerivedLecture): string | null => {
    if (mode === 'learn' && card.nextCorePart?.task.part) {
      const { current, total } = card.nextCorePart.task.part;
      return `Part ${current} of ${total}`;
    }
    if (mode === 'review' && card.nextSrPass) {
      return friendlyReviewLabel(card.nextSrPass.task.interval_units);
    }
    return null;
  };

  const rightHint =
    mode === 'learn'
      ? top && top.remainingCoreCount > 1
        ? '→ Next part'
        : '→ Review'
      : top && top.remainingSrCount > 1
      ? '→ Later'
      : '→ Done';

  const leftHint = top?.lastCompletedSrPass ? '← Previous review' : '← Learn';

  const rightProgress = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD));
  const leftProgress = allowBack
    ? Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD))
    : 0;

  const exitTransform =
    exitDir === 'left'
      ? 'translate3d(-120%, -6px, 0) rotate(-6deg)'
      : mode === 'learn'
      ? 'translate3d(120%, -6px, 0) rotate(6deg)'
      : 'translate3d(48px, -18px, 0) scale(0.92)';

  const cardSurface = top?.isPastDay
    ? 'border-violet-300 bg-violet-50/55 hover:border-violet-400'
    : top?.extraFocus
    ? 'border-violet-200 bg-white hover:border-violet-300'
    : 'border-gray-200 bg-white hover:border-violet-300';

  return (
    <div className="flex min-w-0 flex-col">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h3 className="text-[11px] font-medium uppercase tracking-wider text-gray-500">
          {title}
        </h3>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-gray-600">
          {cards.length}
        </span>
      </div>

      {!top ? (
        <div className="flex min-h-[156px] items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/40 px-4 text-center">
          <p className="text-sm text-gray-400">{emptyLabel}</p>
        </div>
      ) : (
        <div className="relative pb-4">
          {peek2 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 bottom-4 translate-y-3 scale-[0.94] rounded-2xl border border-gray-200/70 bg-gray-50"
            />
          )}
          {peek1 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 bottom-4 translate-y-1.5 scale-[0.97] rounded-2xl border border-gray-200 bg-white/95"
            />
          )}

          <div
            key={topKey}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            style={{
              touchAction: 'pan-y',
              transform: isExiting
                ? exitTransform
                : `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.03}deg)`,
              opacity: isExiting
                ? 0
                : mode === 'review' && rightProgress > 0
                ? 1 - rightProgress * 0.25
                : 1,
              transition: isDragging
                ? 'none'
                : `transform ${EXIT_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${EXIT_MS}ms ease`,
            }}
            className={`relative z-10 flex min-h-[164px] cursor-grab select-none flex-col justify-between gap-4 rounded-2xl border p-4 transition-colors active:cursor-grabbing sm:p-5 ${cardSurface}`}
          >
            {rightProgress > 0.08 && (
              <span
                style={{ opacity: rightProgress }}
                className="pointer-events-none absolute top-3.5 right-3.5 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-medium text-violet-700"
              >
                {rightHint}
              </span>
            )}

            {leftProgress > 0.08 && (
              <span
                style={{ opacity: leftProgress }}
                className="pointer-events-none absolute top-3.5 left-3.5 rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-600"
              >
                {leftHint}
              </span>
            )}

            <div className="flex items-start gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={`Complete ${friendlyLectureLabel(top.lecture)}`}
                onClick={() => triggerMove(top, topKey, 'right')}
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-transparent transition-all duration-150 hover:border-violet-400 hover:bg-violet-50 hover:text-violet-500 active:scale-90"
              >
                <Check className="h-4 w-4" strokeWidth={2.75} />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h4 className="text-lg font-normal tracking-tight text-gray-900 sm:text-xl">
                    {friendlyLectureLabel(top.lecture)}
                  </h4>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      top.isPastDay
                        ? 'bg-violet-200/80 text-violet-800'
                        : top.isToday
                        ? 'bg-violet-100 text-violet-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {formatShortDate(top.activeDate)}
                  </span>
                  {badgeLabel(top) && (
                    <span className="shrink-0 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                      {badgeLabel(top)}
                    </span>
                  )}
                  {top.extraFocus && (
                    <span className="shrink-0 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                      Extra focus
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[13px] leading-snug text-gray-500">
                  {subline(top)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-gray-400">
              <span>{allowBack ? 'Swipe left or right' : 'Swipe right or tap'}</span>
              <span className="shrink-0 tabular-nums text-violet-500">
                {cards.length > 1 ? `+${cards.length - 1} more` : 'Last one'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function LectureDeckView({
  effectiveDays,
  todayDate,
  state,
  onSetTaskCompleted,
}: LectureDeckViewProps) {
  const [showDone, setShowDone] = useState(false);

  const lectures = useMemo(
    () => deriveLectures(effectiveDays, state, todayDate),
    [effectiveDays, state, todayDate]
  );

  const sortDeck = (cards: DerivedLecture[]) =>
    [...cards].sort((a, b) => {
      const aPast = a.isPastDay ? 0 : 1;
      const bPast = b.isPastDay ? 0 : 1;
      if (aPast !== bPast) return aPast - bPast;
      const dateCmp = a.activeDate.localeCompare(b.activeDate);
      if (dateCmp !== 0) return dateCmp;
      return lectureNumber(a.lecture) - lectureNumber(b.lecture);
    });

  const todayLearn = sortDeck(
    lectures.filter((l) => l.isToday && l.stage === 'learn')
  );
  const todayReview = sortDeck(
    lectures.filter((l) => l.isToday && l.stage === 'review')
  );
  const laterLearn = sortDeck(
    lectures.filter((l) => !l.isToday && l.stage === 'learn')
  );
  const laterReview = sortDeck(
    lectures.filter((l) => !l.isToday && l.stage === 'review')
  );
  const doneCards = lectures.filter((l) => l.stage === 'done');

  const allDone =
    todayLearn.length === 0 &&
    todayReview.length === 0 &&
    laterLearn.length === 0 &&
    laterReview.length === 0;

  const handleAdvanceLearn = (card: DerivedLecture) => {
    if (card.nextCorePart) {
      onSetTaskCompleted(card.nextCorePart.task.id, true);
    }
  };

  const handleAdvanceReview = (card: DerivedLecture) => {
    if (card.nextSrPass) {
      onSetTaskCompleted(card.nextSrPass.task.id, true);
    }
  };

  const handleMoveBackFromReview = (card: DerivedLecture) => {
    if (card.lastCompletedSrPass) {
      onSetTaskCompleted(card.lastCompletedSrPass.task.id, false);
    } else if (card.lastCompletedCorePart) {
      onSetTaskCompleted(card.lastCompletedCorePart.task.id, false);
    }
  };

  const handleReopenFromDone = (card: DerivedLecture) => {
    if (card.lastCompletedSrPass) {
      onSetTaskCompleted(card.lastCompletedSrPass.task.id, false);
    } else if (card.lastCompletedCorePart) {
      onSetTaskCompleted(card.lastCompletedCorePart.task.id, false);
    }
  };

  return (
    <section className="mt-7 flex-1 sm:mt-8">
      {allDone ? (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/40 px-6 py-14 text-center">
          <p className="text-lg font-normal text-gray-900">
            All {lectures.length} lectures done
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-sm font-medium text-gray-900">Today</h2>
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-violet-700">
                {formatShortDate(todayDate)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5">
              <SwipeDeck
                title="Learn"
                cards={todayLearn}
                mode="learn"
                emptyLabel="Nothing today"
                todayDate={todayDate}
                onAdvance={handleAdvanceLearn}
              />

              <SwipeDeck
                title="Review"
                cards={todayReview}
                mode="review"
                emptyLabel="Nothing today"
                todayDate={todayDate}
                onAdvance={handleAdvanceReview}
                onMoveBack={handleMoveBackFromReview}
              />
            </div>
          </div>

          <hr className="border-gray-200" />

          <div className="opacity-40 transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-sm font-medium text-gray-700">Later</h2>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-5">
              <SwipeDeck
                title="Learn"
                cards={laterLearn}
                mode="learn"
                emptyLabel="All caught up"
                todayDate={todayDate}
                onAdvance={handleAdvanceLearn}
              />

              <SwipeDeck
                title="Review"
                cards={laterReview}
                mode="review"
                emptyLabel="Nothing yet"
                todayDate={todayDate}
                onAdvance={handleAdvanceReview}
                onMoveBack={handleMoveBackFromReview}
              />
            </div>
          </div>
        </div>
      )}

      {doneCards.length > 0 && (
        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setShowDone((prev) => !prev)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-full px-3.5 text-xs text-gray-400 transition-colors hover:bg-violet-50 hover:text-violet-700"
          >
            Done · {doneCards.length}
            {showDone ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {showDone && (
            <div className="mt-3 w-full space-y-2 rounded-2xl border border-gray-100 bg-gray-50/60 p-3">
              {doneCards.map((card) => (
                <button
                  key={card.lecture}
                  type="button"
                  role="checkbox"
                  aria-checked={true}
                  onClick={() => handleReopenFromDone(card)}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-2.5 text-left transition-all duration-150 hover:border-violet-200 active:scale-[0.99]"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-violet-500 bg-violet-500 text-white">
                    <Check className="h-3 w-3" strokeWidth={2.75} />
                  </span>
                  <span className="flex-1 text-sm text-gray-400 line-through">
                    {friendlyLectureLabel(card.lecture)}
                  </span>
                  <span className="text-[11px] tabular-nums text-gray-300">
                    {formatShortDate(card.activeDate)}
                  </span>
                  {card.extraFocus && (
                    <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] text-violet-400">
                      Extra focus
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
