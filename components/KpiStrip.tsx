'use client';

import { KpiSummary } from '@/lib/types';

interface KpiStripProps {
  kpis: KpiSummary;
}

export function KpiStrip({ kpis }: KpiStripProps) {
  const items = [
    {
      label: 'Overall',
      value: `${kpis.overallPercent}%`,
      pct: kpis.overallPercent,
    },
    {
      label: 'Lectures',
      value: `${kpis.lecturesReviewed}/${kpis.lecturesTotal}`,
      pct: kpis.lecturesTotal
        ? Math.round((kpis.lecturesReviewed / kpis.lecturesTotal) * 100)
        : 0,
    },
    {
      label: 'Problem sets',
      value: `${kpis.psetsCompleted}/${kpis.psetsTotal}`,
      pct: kpis.psetsTotal
        ? Math.round((kpis.psetsCompleted / kpis.psetsTotal) * 100)
        : 0,
    },
    {
      label: 'Exams',
      value: `${kpis.examsCompleted}/${kpis.examsTotal}`,
      pct: kpis.examsTotal
        ? Math.round((kpis.examsCompleted / kpis.examsTotal) * 100)
        : 0,
    },
    {
      label: 'Reviews',
      value: `${kpis.srAdherencePercent}%`,
      pct: kpis.srAdherencePercent,
    },
  ];

  return (
    <section
      aria-label="Progress"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-gray-200 bg-gray-200 sm:grid-cols-3 lg:grid-cols-5"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`flex flex-col justify-between bg-white px-4 py-3.5 ${
            idx === items.length - 1 ? 'col-span-2 sm:col-span-1' : ''
          }`}
        >
          <span className="text-[11px] font-medium text-gray-500">
            {item.label}
          </span>
          <span className="mt-1 text-2xl font-normal tracking-tight text-gray-900 tabular-nums">
            {item.value}
          </span>
          <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-violet-100/80">
            <div
              className="h-full rounded-full bg-violet-400 transition-all duration-300"
              style={{ width: `${Math.min(100, item.pct)}%` }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}
