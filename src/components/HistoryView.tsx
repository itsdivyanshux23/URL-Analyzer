import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, Search, Trash2 } from 'lucide-react';
import { historyToCsv, triggerFileDownload } from '../lib/batchExport';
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

  const handleExport = () => {
    const csv = historyToCsv(visibleEntries);
    triggerFileDownload(csv, 'linklens-history.csv', 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Scan History
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Stored strictly in your browser’s local storage. Click any entry to re-open its full
            anatomy and risk breakdown.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
            {confirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
                >
                  Clear all ({entries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear history
              </button>
            )}
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900">No scans saved yet</h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Every URL you inspect or triage in Batch Scan is recorded here so you can compare domains
            or export reports later.
          </p>
          <button
            type="button"
            onClick={onGoToInspector}
            className="mt-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 cursor-pointer"
          >
            Scan First URL
          </button>
        </div>
      ) : (
        <section className="space-y-4">
          {/* Search & filter row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start" role="tablist" aria-label="Filter history by verdict">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'high', label: 'High Risk' },
                  { id: 'suspicious', label: 'Suspicious' },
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
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved URLs"
                aria-label="Search scan history"
                className="h-9 w-full sm:w-64 rounded-md border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Host</th>
                  <th className="px-4 py-3">Verdict</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3">Scanned</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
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
                      <tr key={entry.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="max-w-[260px] px-4 py-3">
                          <code className="block truncate font-mono text-xs text-slate-800" title={entry.rawInput}>
                            {entry.rawInput}
                          </code>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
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
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                            >
                              Inspect
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
                              aria-label={`Delete ${entry.rawInput} from history`}
                              className="text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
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
