'use client';

import Link from 'next/link';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, RotateCcw, Upload } from 'lucide-react';
import { CalendarGrid } from './CalendarGrid';
import { DayDrawer } from './DayDrawer';
import { KpiStrip } from './KpiStrip';
import { SrMatrix } from './SrMatrix';
import { CalendarData } from '@/lib/types';
import { useLocalToday } from '@/lib/useLocalToday';
import { sanitizeImportedState, useStudyState } from '@/lib/useStudyState';
import { buildEffectiveSchedule, computeKpis } from '@/lib/validators';

interface ProgramViewProps {
  calendar: CalendarData;
  source: string;
}

export function ProgramView({ calendar, source }: ProgramViewProps) {
  const { state, setState, toggleComplete, resetAll } = useStudyState();
  const { deviceToday, resolvedToday } = useLocalToday(calendar);

  const [selectedDate, setSelectedDate] = useState<string>(
    calendar.days[0]?.date ?? '2026-12-21'
  );
  const manualPickRef = useRef(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!deviceToday || manualPickRef.current) return;
    setSelectedDate(resolvedToday);
  }, [deviceToday, resolvedToday]);

  const handleSelectDate = (date: string) => {
    manualPickRef.current = date !== resolvedToday;
    setSelectedDate(date);
  };

  const handleJumpToday = () => {
    manualPickRef.current = false;
    setSelectedDate(resolvedToday);
  };

  const effectiveDays = useMemo(
    () => buildEffectiveSchedule(calendar, state),
    [calendar, state]
  );

  const kpis = useMemo(
    () => computeKpis(calendar, effectiveDays, state),
    [calendar, effectiveDays, state]
  );

  const selectedEntry =
    effectiveDays.find((d) => d.day.date === selectedDate) ?? effectiveDays[0];

  const handleExport = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      source,
      state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neuro80-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = sanitizeImportedState(JSON.parse(text));
      if (!parsed) {
        setImportError('Invalid backup file.');
        return;
      }
      setState(parsed);
      setImportError(null);
    } catch {
      setImportError('Could not read file.');
    }
  };

  const handleReset = () => {
    resetAll();
    setConfirmReset(false);
    setImportError(null);
  };

  return (
    <div className="mx-auto max-w-[1380px] overflow-x-clip px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-violet-700 transition-colors hover:text-violet-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Today
          </Link>
          <h1 className="text-2xl font-normal tracking-tight text-gray-900 sm:text-3xl">
            Full Plan
          </h1>
          <p className="mt-1 text-sm text-gray-400">Dec 21 – Jan 14</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {deviceToday && selectedDate !== resolvedToday && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="inline-flex min-h-[40px] items-center rounded-full border border-violet-200 bg-violet-50 px-4 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-100"
            >
              Today
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 text-xs font-medium text-gray-700 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
          >
            <Download className="h-3.5 w-3.5 text-violet-400" />
            Save
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 text-xs font-medium text-gray-700 transition-colors hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
          >
            <Upload className="h-3.5 w-3.5 text-violet-400" />
            Load
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportChange}
            className="hidden"
          />

          {confirmReset ? (
            <div className="inline-flex min-h-[40px] items-center gap-2.5 rounded-full border border-rose-200 bg-rose-50 px-4 text-xs">
              <span className="text-rose-700">Reset?</span>
              <button
                type="button"
                onClick={handleReset}
                className="font-medium text-rose-700 underline"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-gray-500"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 text-xs text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-900"
              aria-label="Reset progress"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {importError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {importError}
        </div>
      )}

      <KpiStrip kpis={kpis} />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)] lg:items-start">
        <CalendarGrid
          days={effectiveDays}
          selectedDate={selectedEntry?.day.date ?? selectedDate}
          todayDate={deviceToday}
          state={state}
          onSelectDate={handleSelectDate}
        />

        {selectedEntry && (
          <DayDrawer
            entry={selectedEntry}
            todayDate={deviceToday}
            state={state}
            onToggleComplete={toggleComplete}
          />
        )}
      </div>

      <div className="mt-8">
        <SrMatrix
          calendar={calendar}
          effectiveDays={effectiveDays}
          todayDate={deviceToday}
          state={state}
          onToggleComplete={toggleComplete}
          onSelectDate={handleSelectDate}
        />
      </div>
    </div>
  );
}
