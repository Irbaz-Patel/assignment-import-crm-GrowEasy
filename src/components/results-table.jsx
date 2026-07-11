"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { CRM_FIELDS, CRM_FIELD_LABELS } from "@/lib/crm-fields.js";
import { CheckCircle2, XCircle, AlertTriangle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const STATUS_STYLES = {
  GOOD_LEAD_FOLLOW_UP:
    "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  DID_NOT_CONNECT:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  BAD_LEAD: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  SALE_DONE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
};

function StatusBadge({ status }) {
  if (!status)
    return <span className="text-slate-300 dark:text-slate-600">—</span>;
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap",
        STATUS_STYLES[status] ||
          "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

function downloadCsv(records, filename) {
  if (!records || records.length === 0) return;

  const header = CRM_FIELDS.join(",");
  const rows = records.map((r) => {
    return CRM_FIELDS.map((f) => {
      const val = r[f] || "";
      const escaped = String(val).replace(/"/g, '""');
      if (
        escaped.includes(",") ||
        escaped.includes('"') ||
        escaped.includes("\n")
      ) {
        return `"${escaped}"`;
      }
      return escaped;
    }).join(",");
  });
  const csv = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ResultsTable({ result }) {
  const [activeTab, setActiveTab] = useState("imported");

  // Get stats from result - handle both formats
  const stats = result?.stats || {};
  const total = stats.total || result?.total_input || 0;
  const importedCount = stats.imported || result?.total_imported || 0;
  const skippedCount = stats.skipped || result?.total_skipped || 0;

  // Get records - handle both formats
  const allRecords = result?.records || [];

  // If records have _skip flag, filter them
  const hasSkipFlag = allRecords.some((r) => r._skip !== undefined);

  let imported = [];
  let skipped = [];

  if (hasSkipFlag) {
    imported = allRecords.filter((r) => !r._skip);
    skipped = allRecords.filter((r) => r._skip);
  } else {
    // If no _skip flag, use the separate arrays
    imported = allRecords;
    skipped = result?.skipped || [];
  }

  // If skipped is empty but skippedCount > 0, check if we need to show skipped records differently
  if (skipped.length === 0 && skippedCount > 0) {
    // Try to find skipped records in the records array by checking for missing contact info
    const potentialSkipped = allRecords.filter(
      (r) => !r.email && !r.mobile_without_country_code,
    );
    if (potentialSkipped.length > 0) {
      skipped = potentialSkipped.map((r) => ({
        ...r,
        _skip_reason: r._skip_reason || "No email or mobile number",
      }));
      imported = allRecords.filter(
        (r) => r.email || r.mobile_without_country_code,
      );
    }
  }

  const displayRecords = activeTab === "imported" ? imported : skipped;

  return (
    <div className="w-full space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm font-medium">
            <AlertTriangle className="w-4 h-4" />
            Total
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-800 dark:text-slate-100">
            {total}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/20 p-4">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Imported
          </div>
          <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
            {importedCount || imported.length}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-950/20 p-4">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-sm font-medium">
            <XCircle className="w-4 h-4" />
            Skipped
          </div>
          <p className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-300">
            {skippedCount || skipped.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-sm font-medium">
            <Download className="w-4 h-4" />
            Export
          </div>
          <Button
            size="sm"
            variant="outline"
            className="mt-1"
            disabled={imported.length === 0}
            onClick={() => downloadCsv(imported, "groweasy-crm-import.csv")}
          >
            Download CSV
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700">
        <button
          onClick={() => setActiveTab("imported")}
          className={cn(
            "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
            activeTab === "imported"
              ? "border-blue-500 text-blue-600 dark:text-blue-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300",
          )}
        >
          Imported ({imported.length})
        </button>
        <button
          onClick={() => setActiveTab("skipped")}
          className={cn(
            "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
            activeTab === "skipped"
              ? "border-amber-500 text-amber-600 dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300",
          )}
        >
          Skipped ({skipped.length})
        </button>
      </div>

      {/* Table */}
      {displayRecords.length === 0 ? (
        <div className="flex items-center justify-center py-12 text-slate-400">
          No {activeTab} records
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-auto max-h-[520px]">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-3 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    #
                  </th>
                  {activeTab === "skipped" ? (
                    <>
                      <th className="bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-3 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        Reason
                      </th>
                      <th className="bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-3 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        Raw Data
                      </th>
                    </>
                  ) : (
                    CRM_FIELDS.map((f) => (
                      <th
                        key={f}
                        className="bg-slate-50 dark:bg-slate-800 border-b border-r border-slate-200 dark:border-slate-700 px-3 py-3 text-left font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        {CRM_FIELD_LABELS[f]}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {displayRecords.map((row, idx) => (
                  <tr
                    key={idx}
                    className={cn(
                      "hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-colors",
                      idx % 2 === 0
                        ? "bg-white dark:bg-slate-900"
                        : "bg-slate-50/50 dark:bg-slate-800/30",
                    )}
                  >
                    <td className="sticky left-0 z-10 bg-inherit border-b border-r border-slate-200 dark:border-slate-700 px-3 py-2.5 text-slate-400 font-mono text-xs whitespace-nowrap">
                      {idx + 1}
                    </td>
                    {activeTab === "skipped" ? (
                      <>
                        <td className="border-b border-r border-slate-100 dark:border-slate-800 px-3 py-2.5 text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {row._skip_reason || "No email or mobile number"}
                        </td>
                        <td className="border-b border-r border-slate-100 dark:border-slate-800 px-3 py-2.5 text-slate-600 dark:text-slate-400 text-xs">
                          <details>
                            <summary className="cursor-pointer hover:text-slate-800 dark:hover:text-slate-300">
                              View raw data
                            </summary>
                            <pre className="mt-1 p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs overflow-x-auto max-w-[300px]">
                              {JSON.stringify(row.raw || row, null, 2)}
                            </pre>
                          </details>
                        </td>
                      </>
                    ) : (
                      CRM_FIELDS.map((f) => (
                        <td
                          key={f}
                          className="border-b border-r border-slate-100 dark:border-slate-800 px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[200px] overflow-hidden text-ellipsis"
                          title={row[f] || ""}
                        >
                          {f === "crm_status" ? (
                            <StatusBadge status={row[f]} />
                          ) : row[f] ? (
                            row[f]
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">
                              —
                            </span>
                          )}
                        </td>
                      ))
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
