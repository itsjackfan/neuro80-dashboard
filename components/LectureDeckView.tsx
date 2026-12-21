'use client';

import { PointerEvent, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatShortDate,
  friendlyDeckSubline,
  friendlyLectureLabel,
  isLectureL12toL20,
  lectureNumber,
} from '@/lib/format';
import { EffectiveDay, LectureStage, PersistedState } from '@/lib/types';

interface LectureCardInfo {
  lecture: string;
  parts: number;
  estimatedHours: number;
  reviewHours: number;
  extraFocus: boolean;
  learnDates: string[];
  reviewDates: string[];
  isToday: boolean;
}

interface LectureDeckViewProps {
  effectiveDays: EffectiveDay[];
  todayDate: string;
  state: PersistedState;
  onSetStage: (lecture: string, stage: LectureStage) => void;
}

const SWIPE_THRESHOLD = 88;
const EXIT_MS = 260;

interface SwipeDeckProps {
  title: string;
  cards: LectureCardInfo[];
  mode: 'learn' | 'review';
  emptyLabel: string;
  todayDate: string;
  onAdvance: (lecture: string) => void;
  onMoveBack?: (lecture: string) => void;
}

function formatDateRange(dates: string[]): string {
  if (dates.length === 0) return '';
  if (dates.length === 1) return formatShortDate(dates[0]);
  return `${formatShortDate(dates[0])} – ${formatShortDate(dates[dates.length - 1])}`;
}

function isFromPastDay(
  card: LectureCardInfo,
  mode: 'learn' | 'review',
  todayDate: string
): boolean {
  if (mode === 'learn') {
    return (
      card.learnDates.some((d) => d < todayDate) ||
      card.reviewDates.some((d) => d < todayDate)
    );
  }
  return card.reviewDates.some((d) => d < todayDate);
}

function earliestDueDate(card: LectureCardInfo, mode: 'learn' | 'review'): string {
  const dates =
    mode === 'learn'
      ? [...card.learnDates, ...card.reviewDates]
      : card.reviewDates.length > 0
      ? card.reviewDates
      : card.learnDates;
  return dates.sort()[0] ?? '9999-12-31';
}

function getCardDateLabel(
  card: LectureCardInfo,
  mode: 'learn' | 'review',
  todayDate: string
): string {
  if (mode === 'learn') {
    if (card.learnDates.length > 0) {
      return formatDateRange(card.learnDates);
    }
    const dueReview =
      card.reviewDates.find((d) => d <= todayDate) ?? card.reviewDates[0];
    return dueReview ? formatShortDate(dueReview) : '';
  }

  const overdueReview = card.reviewDates.find((d) => d < todayDate);
  if (overdueReview) return formatShortDate(overdueReview);
  if (card.reviewDates.includes(todayDate)) return formatShortDate(todayDate);
  const nextReview = card.reviewDates.find((d) => d > todayDate);
  if (nextReview) return formatShortDate(nextReview);
  return formatDateRange(card.learnDates);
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
  const [exitingLecture, setExitingLecture] = useState<string | null>(null);
  const startXRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  const top = cards[0];
  const peek1 = cards[1];
  const peek2 = cards[2];
  const isExiting = top && exitingLecture === top.lecture;
  const topIsPast = top ? isFromPastDay(top, mode, todayDate) : false;

  const triggerMove = (lecture: string, dir: 'right' | 'left') => {
    if (exitingLecture) return;
    setIsDragging(false);
    setDragX(0);
    setExitDir(dir);
    setExitingLecture(lecture);
    window.setTimeout(() => {
      if (dir === 'right') {
        onAdvance(lecture);
      } else if (onMoveBack) {
        onMoveBack(lecture);
      }
      setExitingLecture(null);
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
    setDragX(onMoveBack ? dx : Math.max(-24, dx));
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
      triggerMove(top.lecture, 'right');
    } else if (onMoveBack && dx <= -SWIPE_THRESHOLD) {
      triggerMove(top.lecture, 'left');
    } else {
      setDragX(0);
    }
  };

  const subline = (card: LectureCardInfo) => {
    if (card.parts === 0) {
      return friendlyDeckSubline(
        card.lecture,
        'review',
        card.extraFocus,
        0,
        0,
        card.reviewHours
      );
    }
    return friendlyDeckSubline(
      card.lecture,
      mode,
      card.extraFocus,
      card.parts,
      card.estimatedHours,
      card.reviewHours
    );
  };

  const rightProgress = Math.min(1, Math.max(0, dragX / SWIPE_THRESHOLD));
  const leftProgress = onMoveBack
    ? Math.min(1, Math.max(0, -dragX / SWIPE_THRESHOLD))
    : 0;

  const exitTransform =
    exitDir === 'left'
      ? 'translate3d(-120%, -6px, 0) rotate(-6deg)'
      : mode === 'learn'
      ? 'translate3d(120%, -6px, 0) rotate(6deg)'
      : 'translate3d(48px, -18px, 0) scale(0.92)';

  const cardSurface = topIsPast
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
            key={top.lecture}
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
                {mode === 'learn' ? '→ Review' : '→ Done'}
              </span>
            )}

            {leftProgress > 0.08 && (
              <span
                style={{ opacity: leftProgress }}
                className="pointer-events-none absolute top-3.5 left-3.5 rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-medium text-gray-600"
              >
                ← Learn
              </span>
            )}

            <div className="flex items-start gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={
                  mode === 'learn'
                    ? `Move ${friendlyLectureLabel(top.lecture)} to Review`
                    : `Finish ${friendlyLectureLabel(top.lecture)}`
                }
                onClick={() => triggerMove(top.lecture, 'right')}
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
                      topIsPast
                        ? 'bg-violet-200/80 text-violet-800'
                        : top.isToday
                        ? 'bg-violet-100 text-violet-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {getCardDateLabel(top, mode, todayDate)}
                  </span>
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
              <span>{onMoveBack ? 'Swipe left or right' : 'Swipe right or tap'}</span>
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
  onSetStage,
}: LectureDeckViewProps) {
  const [showDone, setShowDone] = useState(false);

  const lectures = useMemo<LectureCardInfo[]>(() => {
    const map = new Map<string, LectureCardInfo>();

    const ensure = (lecture: string): LectureCardInfo => {
      const existing = map.get(lecture);
      if (existing) return existing;
      const created: LectureCardInfo = {
        lecture,
        parts: 0,
        estimatedHours: 0,
        reviewHours: 0,
        extraFocus: isLectureL12toL20(lecture),
        learnDates: [],
        reviewDates: [],
        isToday: false,
      };
      map.set(lecture, created);
      return created;
    };

    for (const entry of effectiveDays) {
      for (const { task } of entry.coreTasks) {
        if (task.category === 'lecture' && task.lecture) {
          const item = ensure(task.lecture);
          item.parts += 1;
          item.estimatedHours += task.estimated_hours;
          if (!item.learnDates.includes(entry.day.date)) {
            item.learnDates.push(entry.day.date);
          }
        }
      }
      for (const { task } of entry.srTasks) {
        const item = ensure(task.lecture);
        if (task.interval_units === 1 || item.reviewHours === 0) {
          item.reviewHours = task.estimated_hours;
        }
        if (!item.reviewDates.includes(entry.day.date)) {
          item.reviewDates.push(entry.day.date);
        }
      }
    }

    const list = [...map.values()].sort(
      (a, b) => lectureNumber(a.lecture) - lectureNumber(b.lecture)
    );

    for (const item of list) {
      item.learnDates.sort();
      item.reviewDates.sort();
      item.isToday =
        item.learnDates.some((d) => d <= todayDate) ||
        item.reviewDates.some((d) => d <= todayDate);
    }

    return list;
  }, [effectiveDays, todayDate]);

  const stageOf = (lecture: string): LectureStage =>
    state.lectureStage?.[lecture] ?? 'learn';

  const sortDeck = (cards: LectureCardInfo[], mode: 'learn' | 'review') =>
    [...cards].sort((a, b) => {
      const aPast = isFromPastDay(a, mode, todayDate) ? 0 : 1;
      const bPast = isFromPastDay(b, mode, todayDate) ? 0 : 1;
      if (aPast !== bPast) return aPast - bPast;
      const dateCmp = earliestDueDate(a, mode).localeCompare(
        earliestDueDate(b, mode)
      );
      if (dateCmp !== 0) return dateCmp;
      return lectureNumber(a.lecture) - lectureNumber(b.lecture);
    });

  const todayLearn = sortDeck(
    lectures.filter((l) => l.isToday && stageOf(l.lecture) === 'learn'),
    'learn'
  );
  const todayReview = sortDeck(
    lectures.filter((l) => l.isToday && stageOf(l.lecture) === 'review'),
    'review'
  );
  const laterLearn = sortDeck(
    lectures.filter((l) => !l.isToday && stageOf(l.lecture) === 'learn'),
    'learn'
  );
  const laterReview = sortDeck(
    lectures.filter((l) => !l.isToday && stageOf(l.lecture) === 'review'),
    'review'
  );
  const doneCards = lectures.filter((l) => stageOf(l.lecture) === 'done');

  const allDone =
    todayLearn.length === 0 &&
    todayReview.length === 0 &&
    laterLearn.length === 0 &&
    laterReview.length === 0;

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
                onAdvance={(lecture) => onSetStage(lecture, 'review')}
              />

              <SwipeDeck
                title="Review"
                cards={todayReview}
                mode="review"
                emptyLabel="Nothing today"
                todayDate={todayDate}
                onAdvance={(lecture) => onSetStage(lecture, 'done')}
                onMoveBack={(lecture) => onSetStage(lecture, 'learn')}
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
                onAdvance={(lecture) => onSetStage(lecture, 'review')}
              />

              <SwipeDeck
                title="Review"
                cards={laterReview}
                mode="review"
                emptyLabel="Nothing yet"
                todayDate={todayDate}
                onAdvance={(lecture) => onSetStage(lecture, 'done')}
                onMoveBack={(lecture) => onSetStage(lecture, 'learn')}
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
                  onClick={() => onSetStage(card.lecture, 'review')}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-2.5 text-left transition-all duration-150 hover:border-violet-200 active:scale-[0.99]"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-violet-500 bg-violet-500 text-white">
                    <Check className="h-3 w-3" strokeWidth={2.75} />
                  </span>
                  <span className="flex-1 text-sm text-gray-400 line-through">
                    {friendlyLectureLabel(card.lecture)}
                  </span>
                  <span className="text-[11px] tabular-nums text-gray-300">
                    {card.learnDates.length > 0
                      ? formatDateRange(card.learnDates)
                      : formatShortDate(card.reviewDates[0] ?? todayDate)}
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
