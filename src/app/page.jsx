"use client";

import { useState, useCallback, useRef } from "react";
import Papa from "papaparse";
import UploadZone from "@/components/upload-zone";
import PreviewTable from "@/components/preview-table";
import ResultsTable from "@/components/results-table";
import ThemeToggle from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  FileSpreadsheet,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Zap,
  Database,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "upload", label: "Upload CSV", icon: FileSpreadsheet },
  { id: "preview", label: "Preview Data", icon: Database },
  { id: "results", label: "Parsed Results", icon: CheckCircle2 },
];

export default function Home() {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [csvData, setCsvData] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [importError, setImportError] = useState(null);
  const abortRef = useRef(false);

  const handleFileSelected = useCallback((selectedFile) => {
    setFile(selectedFile);
    setCsvData(null);
    setParseError(null);
    setResult(null);
    setProgress(null);

    if (!selectedFile) {
      setStep(0);
      return;
    }

    setParsing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result;
        const parseResult = Papa.parse(text, {
          header: true,
          skipEmptyLines: "greedy",
          transformHeader: (h) => h.trim(),
        });

        const records = (parseResult.data || [])
          .map((row) => {
            const cleanRow = {};
            for (const [key, value] of Object.entries(row)) {
              cleanRow[key] =
                value !== null && value !== undefined
                  ? String(value).trim()
                  : "";
            }
            return cleanRow;
          })
          .filter((row) => Object.values(row).some((v) => v !== ""));

        if (records.length === 0) {
          setParseError("No valid data rows found in this CSV file.");
          setParsing(false);
          return;
        }

        setCsvData(records);
        setStep(1);
        setParsing(false);
      } catch (err) {
        setParseError(
          "Failed to parse CSV: " +
            (err instanceof Error ? err.message : String(err)),
        );
        setParsing(false);
      }
    };
    reader.onerror = () => {
      setParseError("Failed to read file.");
      setParsing(false);
    };
    reader.readAsText(selectedFile);
  }, []);

  const handleConfirmImport = useCallback(async () => {
    if (!csvData || csvData.length === 0) return;

    setProcessing(true);
    setImportError(null);
    setProgress(null);
    abortRef.current = false;

    try {
      // Send CSV data as JSON
      const response = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: Papa.unparse(csvData) }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.details || err.error || "Import failed");
      }

      const data = await response.json();
      setResult(data);
      setStep(2);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    } finally {
      setProcessing(false);
    }
  }, [csvData]);

  const handleReset = useCallback(() => {
    setStep(0);
    setFile(null);
    setCsvData(null);
    setResult(null);
    setParseError(null);
    setImportError(null);
    setProgress(null);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-800 dark:text-slate-100 leading-none">
                GrowEasy CRM
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                AI CSV Importer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              AI-Powered
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Hero / Steps */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4">
        {step === 0 && (
          <div className="text-center mb-8 animate-fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-xs font-medium mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Intelligent Field Mapping
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
              Import Any CSV. Extract CRM Leads.
            </h2>
            <p className="mt-3 text-base text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
              Upload CSVs from Facebook Lead Ads, Google Ads, Excel, real estate
              CRMs, or any format — our AI intelligently maps columns to
              GrowEasy CRM fields.
            </p>
          </div>
        )}

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-1 sm:gap-3 mb-8">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const isActive = step === idx;
            const isComplete = step > idx;
            return (
              <div key={s.id} className="flex items-center">
                <div
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl transition-all",
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400"
                      : isComplete
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-600",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold transition-all",
                      isActive
                        ? "bg-blue-500 text-white"
                        : isComplete
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-400",
                    )}
                  >
                    {isComplete ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      idx + 1
                    )}
                  </div>
                  <span className="hidden sm:inline text-sm font-medium">
                    {s.label}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div
                    className={cn(
                      "w-6 sm:w-12 h-0.5 mx-1 transition-colors",
                      isComplete
                        ? "bg-emerald-400"
                        : "bg-slate-200 dark:bg-slate-800",
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        {/* Step 0: Upload */}
        {step === 0 && (
          <div className="max-w-3xl mx-auto animate-slide-up">
            <UploadZone
              onFileSelected={handleFileSelected}
              disabled={parsing}
            />

            {parsing && (
              <div className="mt-6 flex items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm font-medium">Parsing CSV...</span>
              </div>
            )}

            {parseError && (
              <div className="mt-6 flex items-start gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/50">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                    Parse Error
                  </p>
                  <p className="text-sm text-rose-600 dark:text-rose-400 mt-0.5">
                    {parseError}
                  </p>
                </div>
              </div>
            )}

            {/* Feature cards */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  icon: Sparkles,
                  title: "AI Field Mapping",
                  desc: "Intelligently maps any column name to CRM fields",
                },
                {
                  icon: ShieldCheck,
                  title: "Smart Validation",
                  desc: "Validates emails, phones, dates, and statuses",
                },
                {
                  icon: Database,
                  title: "Batch Processing",
                  desc: "Handles large CSVs with batch AI extraction",
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 mb-3">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                      {f.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {f.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 1: Preview */}
        {step === 1 && (
          <div className="animate-slide-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  Preview Your Data
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Review the uploaded rows below. No AI processing has happened
                  yet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  disabled={processing}
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" />
                  Back
                </Button>
                <Button
                  onClick={handleConfirmImport}
                  disabled={processing || !csvData}
                >
                  {processing ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 mr-1.5" />
                  )}
                  {processing ? "Processing..." : "Confirm Import"}
                </Button>
              </div>
            </div>

            <PreviewTable data={csvData} maxRows={100} />

            {/* Processing overlay */}
            {processing && (
              <div className="mt-6 p-6 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50 animate-fade-in">
                <div className="flex items-center gap-3 mb-4">
                  <div className="relative">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-blue-700 dark:text-blue-300">
                      AI Extraction in Progress
                    </p>
                    <p className="text-sm text-blue-600 dark:text-blue-400">
                      Intelligently mapping {csvData?.length || 0} records to
                      CRM format...
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                    Sending records to AI in batches
                  </div>
                  <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                    <div
                      className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"
                      style={{ animationDelay: "0.2s" }}
                    />
                    Mapping fields to GrowEasy CRM format
                  </div>
                  <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                    <div
                      className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"
                      style={{ animationDelay: "0.4s" }}
                    />
                    Validating and normalizing records
                  </div>
                </div>
              </div>
            )}

            {importError && (
              <div className="mt-6 flex items-start gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/50">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                    Import Failed
                  </p>
                  <p className="text-sm text-rose-600 dark:text-rose-400 mt-0.5">
                    {importError}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Results */}
        {step === 2 && result && (
          <div className="animate-slide-up">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                  Parsed CRM Records
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  AI extraction complete. Review imported and skipped records
                  below.
                </p>
              </div>
              <Button variant="outline" onClick={handleReset}>
                <RefreshCw className="w-4 h-4 mr-1.5" />
                Import Another CSV
              </Button>
            </div>

            <ResultsTable result={result} />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
          GrowEasy CRM — AI-Powered CSV Importer
        </div>
      </footer>
    </div>
  );
}
