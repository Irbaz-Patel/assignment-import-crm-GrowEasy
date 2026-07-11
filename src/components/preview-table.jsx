"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

export default function PreviewTable({ data, maxRows = 100 }) {
  const columns = useMemo(() => {
    if (!data || data.length === 0) return [];
    const colSet = new Set();
    for (const row of data) {
      for (const key of Object.keys(row)) {
        colSet.add(key);
      }
    }
    return Array.from(colSet);
  }, [data]);

  const rows = useMemo(() => (data || []).slice(0, maxRows), [data, maxRows]);

  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400">
        No data to preview
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Showing{" "}
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {rows.length}
          </span>{" "}
          of{" "}
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {data.length}
          </span>{" "}
          rows
          {data.length > maxRows && ` (first ${maxRows})`}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {columns.length}
          </span>{" "}
          columns
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-auto max-h-[480px]">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-4 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr
                  key={idx}
                  className={cn(
                    "hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors",
                    idx % 2 === 0
                      ? "bg-white dark:bg-slate-900"
                      : "bg-slate-50/50 dark:bg-slate-800/30",
                  )}
                >
                  <td className="sticky left-0 z-10 bg-inherit border-b border-r border-slate-200 dark:border-slate-700 px-4 py-2.5 text-slate-400 font-mono text-xs whitespace-nowrap">
                    {idx + 1}
                  </td>
                  {columns.map((col) => (
                    <td
                      key={col}
                      className="border-b border-r border-slate-100 dark:border-slate-800 px-4 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-xs overflow-hidden text-ellipsis"
                      title={row[col] || ""}
                    >
                      {row[col] || (
                        <span className="text-slate-300 dark:text-slate-600">
                          —
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
