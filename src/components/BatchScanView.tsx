import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowUpRight, Download, Search, Upload } from 'lucide-react';
import { SAMPLE_BATCH_URLS, analyzeUrl } from '../lib/analyzer';
import { parseBatchInput, resultsToCsv, triggerFileDownload } from '../lib/batchExport';
import type { AnalysisResult, RiskVerdict } from '../lib/types';
import { getVerdictStyle } from './RiskUI';

interface BatchScanViewProps {
  onInspectUrl: (url: string) => void;
  onSaveBatchToHistory: (results: AnalysisResult[]) => void;
}

type FilterVerdict = 'all' | RiskVerdict;
type SortField = 'score_desc' | 'score_asc' | 'domain';

export function BatchScanView({ onInspectUrl, onSaveBatchToHistory }: BatchScanViewProps) {
  const [rawText, setRawText] = useState('');
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterVerdict>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('score_desc');
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runScanFromText = (text: string) => {
    const urls = parseBatchInput(text, 200);
    if (urls.length === 0) {
      setError('Paste at least one URL (one per line) or upload a .txt / .csv file.');
      return;
    }
    setError('');
    const scanned = urls.map((u) => analyzeUrl(u));
    setResults(scanned);
    setFilter('all');
    setSearchQuery('');
    const valid = scanned.filter((r) => !r.parsed.parseError);
    if (valid.length > 0) {
      onSaveBatchToHistory(valid);
      setNotice(`Scanned ${scanned.length} link${scanned.length === 1 ? '' : 's'} and saved valid entries to History.`);
    } else {
      setNotice('');
    }
  };

  const handleLoadSample = () => {
    const sampleText = SAMPLE_BATCH_URLS.join('\n');
    setRawText(sampleText);
    runScanFromText(sampleText);
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError('Please choose a text or CSV file smaller than 1 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      runScanFromText(content);
    };
    reader.onerror = () => {
      setError('Could not read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const summary = useMemo(() => {
    return results.reduce(
      (acc, r) => {
        acc.total += 1;
        if (r.parsed.parseError) {
          acc.invalid += 1;
        } else if (r.verdict === 'high') {
          acc.high += 1;
        } else if (r.verdict === 'suspicious') {
          acc.suspicious += 1;
        } else {
          acc.low += 1;
        }
        return acc;
      },
      { total: 0, high: 0, suspicious: 0, low: 0, invalid: 0 }
    );
  }, [results]);

  const visibleResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = results.filter((r) => {
      if (filter !== 'all' && r.verdict !== filter) return false;
      if (!q) return true;
      return (
        r.rawInput.toLowerCase().includes(q) ||
        r.parsed.registrableDomain.toLowerCase().includes(q) ||
        r.signals.some((s) => s.title.toLowerCase().includes(q))
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'score_asc') return a.riskScore - b.riskScore;
      if (sortBy === 'domain') {
        return (a.parsed.registrableDomain || a.rawInput).localeCompare(
          b.parsed.registrableDomain || b.rawInput
        );
      }
      return b.riskScore - a.riskScore;
    });
  }, [results, filter, searchQuery, sortBy]);

  const handleExportCsv = () => {
    const csv = resultsToCsv(visibleResults);
    triggerFileDownload(csv, 'linklens-batch-report.csv', 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const payload = visibleResults.map((r) => ({
      url: r.rawInput,
      defangedUrl: r.defangedUrl,
      registrableDomain: r.parsed.registrableDomain,
      verdict: r.verdictLabel,
      riskScore: r.riskScore,
      signals: r.signals.map((s) => ({ title: s.title, severity: s.severity, weight: s.weight })),
      analyzedAt: r.analyzedAt,
    }));
    triggerFileDownload(JSON.stringify(payload, null, 2), 'linklens-batch-report.json', 'application/json');
  };

  return (
    <div className="space-y-8">
      <div className="max-w-2xl">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Batch URL Scan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Paste up to 200 links (one per line) or import a plain-text or CSV file to triage an entire
          list locally. Exports automatically guard against spreadsheet formula injection.
        </p>
      </div>

      {/* Input panel */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="batch-urls-input" className="text-sm font-medium text-slate-900">
            URL list
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLoadSample}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Load sample batch (8 URLs)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,text/plain,text/csv"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload URL list file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import .txt / .csv
            </button>
          </div>
        </div>

        <textarea
          id="batch-urls-input"
          rows={5}
          spellCheck={false}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={'https://example.com/login\nhttps://paypal.com.account-verify.top/signin\nhxxps://www[.]paypa1[.]com/update'}
          className="w-full rounded-md border border-slate-300 bg-slate-50/50 p-3 font-mono text-xs sm:text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
        />

        {error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => runScanFromText(rawText)}
            className="rounded-md bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Scan All Links
          </button>
          {notice && <p className="text-xs text-slate-600">{notice}</p>}
        </div>
      </section>

      {/* Results area */}
      {results.length === 0 ? (
        <div className="border-t border-slate-200 py-12 text-center">
          <p className="text-sm text-slate-600">
            No batch scan results yet. Paste a list of URLs above or try the sample batch to see a
            prioritized triage table.
          </p>
          <button
            type="button"
            onClick={handleLoadSample}
            className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            Load Sample Batch
          </button>
        </div>
      ) : (
        <section className="space-y-5">
          {/* Flat 4-column summary strip */}
          <dl className="grid grid-cols-2 divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
            <div className="p-4">
              <dt className="text-xs text-slate-500">Total scanned</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {summary.total}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-red-700">High risk</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-red-700 tabular-nums">
                {summary.high}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-amber-700">Suspicious</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                {summary.suspicious}
              </dd>
            </div>
            <div className="p-4">
              <dt className="text-xs text-emerald-700">Low risk</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {summary.low}
              </dd>
            </div>
          </dl>

          {/* Controls row */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Filter batch results">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'high', label: 'High Risk' },
                    { id: 'suspicious', label: 'Suspicious' },
                    { id: 'low', label: 'Low Risk' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by domain or signal"
                  aria-label="Filter batch results by domain or signal"
                  className="h-9 w-56 rounded-md border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="batch-sort" className="sr-only">
                Sort results
              </label>
              <select
                id="batch-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-700 focus:outline-none cursor-pointer"
              >
                <option value="score_desc">Highest risk first</option>
                <option value="score_asc">Lowest risk first</option>
                <option value="domain">Domain (A–Z)</option>
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={visibleResults.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                disabled={visibleResults.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                JSON
              </button>
            </div>
          </div>

          {/* High-density hairline table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Registrable Host</th>
                  <th className="px-4 py-3">Verdict</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3">Primary Signal</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleResults.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                      No scanned URLs match the current filter.
                    </td>
                  </tr>
                ) : (
                  visibleResults.map((row) => {
                    const style = getVerdictStyle(row.verdict);
                    const VerdictIcon = style.Icon;
                    const primarySignal =
                      row.parsed.parseError ??
                      row.signals.find((s) => s.weight > 0)?.title ??
                      'Clean domain structure';
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                        <td className="max-w-[260px] px-4 py-3">
                          <code className="block truncate font-mono text-xs text-slate-800" title={row.rawInput}>
                            {row.rawInput}
                          </code>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {row.parsed.parseError ? (
                            'Invalid'
                          ) : row.brandMatch?.matchType === 'homograph' || row.parsed.isPunycode ? (
                            <span className="text-red-700">
                              {row.parsed.hostname}
                              <span className="font-sans text-[11px] text-red-600 ml-1.5">(homograph)</span>
                            </span>
                          ) : (
                            row.parsed.registrableDomain || row.parsed.scheme
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {row.parsed.parseError ? (
                            <span className="text-xs text-slate-500">Invalid</span>
                          ) : (
                            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${style.text}`}>
                              <VerdictIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {style.label}
                            </span>
                          )}
                        </td>
                        <td className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${row.parsed.parseError ? 'text-slate-400' : style.text}`}>
                          {row.parsed.parseError ? '—' : row.riskScore}
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-3 text-xs text-slate-600" title={primarySignal}>
                          {primarySignal}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!row.parsed.parseError && (
                            <button
                              type="button"
                              onClick={() => onInspectUrl(row.rawInput)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                              aria-label={`Inspect ${row.rawInput}`}
                            >
                              Inspect
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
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
