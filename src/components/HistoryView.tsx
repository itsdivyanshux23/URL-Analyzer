import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, FileDown, Search, Trash2 } from 'lucide-react';
import { analyzeUrl } from '../lib/analyzer';
import { historyToCsv, triggerFileDownload } from '../lib/batchExport';
import { exportAnalysisReportPdf, exportHistorySummaryPdf } from '../lib/pdfExport';
import type { HistoryEntry, RiskVerdict } from '../lib/types';
import { formatRelativeTime, getVerdictStyle } from './RiskUI';

interface HistoryViewProps {
  entries: HistoryEntry[];
  onInspectUrl: (url: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onGoToInspector: () => void;
}

type VerdictFilter = 'all' | RiskVerdict;

export function HistoryView({
  entries,
  onInspectUrl,
  onDeleteEntry,
  onClearAll,
  onGoToInspector,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (verdictFilter !== 'all' && item.verdict !== verdictFilter) return false;
      if (!q) return true;
      return (
        item.rawInput.toLowerCase().includes(q) ||
        item.registrableDomain.toLowerCase().includes(q) ||
        item.topSignalTitle.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, verdictFilter]);

  const handleExportCsv = () => {
    triggerFileDownload(historyToCsv(visibleEntries), 'linklens-history.csv', 'text/csv;charset=utf-8;');
  };

  const handleExportSummaryPdf = () => {
    exportHistorySummaryPdf(visibleEntries);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Scan History &amp; Reports
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Search previous scans, re-open individual forensic reports, or export summaries as PDF
            or CSV. Everything stays in your browser’s local storage.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportSummaryPdf}
              disabled={visibleEntries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={visibleEntries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="rounded-md bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-500 cursor-pointer whitespace-nowrap"
                >
                  Clear all ({entries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear history
              </button>
            )}
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-[#0F1624] px-6 py-14 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-100">No scans saved yet</h2>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Every URL you inspect or triage in Batch Scan appears here so you can search, compare
            hosts, or export PDF reports later.
          </p>
          <button
            type="button"
            onClick={onGoToInspector}
            className="mt-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 cursor-pointer"
          >
            Scan First URL
          </button>
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1624] p-1 self-start"
              role="tablist"
              aria-label="Filter history by risk level"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'high', label: 'High Risk' },
                  { id: 'suspicious', label: 'Medium Risk' },
                  { id: 'low', label: 'Low Risk' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={verdictFilter === tab.id}
                  onClick={() => setVerdictFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    verdictFilter === tab.id
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved URLs or hosts"
                aria-label="Search scan history"
                className="h-9 w-full sm:w-64 rounded-md border border-slate-700 bg-[#0F1624] pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0F1624]">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-medium text-slate-400">
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Host</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3">Scanned</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {visibleEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                      No saved scans match your filter.
                    </td>
                  </tr>
                ) : (
                  visibleEntries.map((entry) => {
                    const style = getVerdictStyle(entry.verdict);
                    const VerdictIcon = style.Icon;
                    return (
                      <tr key={entry.id} className="transition-colors hover:bg-slate-800/40">
                        <td className="max-w-[260px] px-4 py-3">
                          <code className="block truncate font-mono text-xs text-slate-200" title={entry.rawInput}>
                            {entry.rawInput}
                          </code>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">
                          {entry.registrableDomain}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                            <VerdictIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {style.label}
                          </span>
                        </td>
                        <td className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${style.text}`}>
                          {entry.riskScore}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {formatRelativeTime(entry.analyzedAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onInspectUrl(entry.rawInput)}
                              aria-label={`Inspect ${entry.rawInput}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                            >
                              Report
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => exportAnalysisReportPdf(analyzeUrl(entry.rawInput))}
                              aria-label={`Export PDF report for ${entry.rawInput}`}
                              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
                            >
                              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
                              aria-label={`Delete ${entry.rawInput} from history`}
                              className="text-slate-500 hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
