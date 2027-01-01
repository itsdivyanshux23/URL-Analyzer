import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileDown,
  GraduationCap,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import { SAMPLE_URLS, analyzeUrl } from '../lib/analyzer';
import { exportAnalysisReportPdf } from '../lib/pdfExport';
import type { HistoryEntry, PracticeProgress, SignalCategory } from '../lib/types';
import { formatRelativeTime, getVerdictStyle } from './RiskUI';

interface DashboardViewProps {
  history: HistoryEntry[];
  practiceProgress: PracticeProgress;
  onScanUrl: (url: string) => void;
  onInspectUrl: (url: string) => void;
  onNavigate: (tab: 'inspector' | 'batch' | 'history' | 'learn' | 'practice') => void;
}

export function DashboardView({
  history,
  practiceProgress,
  onScanUrl,
  onInspectUrl,
  onNavigate,
}: DashboardViewProps) {
  const [quickUrl, setQuickUrl] = useState('');
  const [error, setError] = useState('');

  const stats = useMemo(() => {
    const total = history.length;
    const high = history.filter((h) => h.verdict === 'high').length;
    const medium = history.filter((h) => h.verdict === 'suspicious').length;
    const low = history.filter((h) => h.verdict === 'low').length;

    const categoryCounts = new Map<SignalCategory, number>();
    for (const entry of history) {
      if (entry.topCategories) {
        for (const cat of entry.topCategories) {
          categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
        }
      }
    }
    const topCategories = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return { total, high, medium, low, topCategories };
  }, [history]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickUrl.trim();
    if (!trimmed) {
      setError('Enter a URL or defanged link to scan.');
      return;
    }
    const preview = analyzeUrl(trimmed);
    if (preview.parsed.parseError && !preview.parsed.isDangerousScheme) {
      setError(preview.parsed.parseError);
      return;
    }
    setError('');
    onScanUrl(trimmed);
  };

  const recentScans = history.slice(0, 6);
  const completedScenarios = Object.keys(practiceProgress.answered).length;
  const maxCategoryCount = stats.topCategories[0]?.count ?? 1;

  return (
    <div className="space-y-8">
      {/* Command-bar hero scanner */}
      <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
              URL Threat &amp; Phishing Dashboard
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Analyze suspicious URLs, detect domain spoofing and obfuscation, export forensic PDF
              reports, and build phishing recognition skills locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('batch')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Batch scan multiple URLs
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
          <label htmlFor="dashboard-quick-url" className="sr-only">
            URL to scan
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="dashboard-quick-url"
                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={quickUrl}
                onChange={(e) => {
                  setQuickUrl(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Paste URL to inspect (e.g. https://paypal.com.account-verify.top/signin or hxxps://site[.]com)"
                className="h-12 w-full rounded-lg border border-slate-700 bg-[#090D16] pl-10 pr-4 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <button
              type="submit"
              className="h-12 rounded-lg bg-blue-600 px-6 text-sm font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              Analyze URL
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span>Quick test cases:</span>
          {SAMPLE_URLS.slice(0, 5).map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => onInspectUrl(sample.url)}
              className="font-medium text-slate-300 underline decoration-slate-700 underline-offset-4 transition-colors hover:text-blue-400 hover:decoration-blue-400 whitespace-nowrap cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* 4-column Security Overview KPI strip (strictly computed from history) */}
      <section aria-label="Security overview metrics">
        <dl className="grid grid-cols-2 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0F1624] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div className="p-5">
            <dt className="text-xs text-slate-400">Total scans</dt>
            <dd className="mt-2 font-mono text-3xl font-semibold text-slate-100 tabular-nums">
              {stats.total}
            </dd>
            <div className="mt-1 text-xs text-slate-500">Stored locally</div>
          </div>
          <div className="p-5">
            <dt className="flex items-center gap-1.5 text-xs text-red-400">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              High risk
            </dt>
            <dd className="mt-2 font-mono text-3xl font-semibold text-red-400 tabular-nums">
              {stats.high}
            </dd>
            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              {stats.total > 0 ? `${Math.round((stats.high / stats.total) * 100)}% of scans` : '—'}
            </div>
          </div>
          <div className="p-5">
            <dt className="flex items-center gap-1.5 text-xs text-amber-400">
              <ShieldQuestion className="h-3.5 w-3.5" aria-hidden="true" />
              Medium risk
            </dt>
            <dd className="mt-2 font-mono text-3xl font-semibold text-amber-400 tabular-nums">
              {stats.medium}
            </dd>
            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              {stats.total > 0 ? `${Math.round((stats.medium / stats.total) * 100)}% of scans` : '—'}
            </div>
          </div>
          <div className="p-5">
            <dt className="flex items-center gap-1.5 text-xs text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Low risk
            </dt>
            <dd className="mt-2 font-mono text-3xl font-semibold text-emerald-400 tabular-nums">
              {stats.low}
            </dd>
            <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              {stats.total > 0 ? `${Math.round((stats.low / stats.total) * 100)}% of scans` : '—'}
            </div>
          </div>
        </dl>
      </section>

      {/* Middle Analytics Row: Risk Distribution + Top Signal Categories */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Risk Distribution */}
        <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">Risk Distribution</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {stats.total} scan{stats.total === 1 ? '' : 's'}
            </span>
          </div>

          {stats.total === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              Scan a URL above to populate risk distribution analytics.
            </p>
          ) : (
            <div className="space-y-4">
              {/* Segmented distribution bar */}
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
                {stats.high > 0 && (
                  <div
                    className="h-full bg-red-500"
                    style={{ width: `${(stats.high / stats.total) * 100}%` }}
                    title={`High Risk: ${stats.high}`}
                  />
                )}
                {stats.medium > 0 && (
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${(stats.medium / stats.total) * 100}%` }}
                    title={`Medium Risk: ${stats.medium}`}
                  />
                )}
                {stats.low > 0 && (
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${(stats.low / stats.total) * 100}%` }}
                    title={`Low Risk: ${stats.low}`}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4 text-xs">
                <div>
                  <div className="text-red-400 font-medium">High Risk</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {Math.round((stats.high / stats.total) * 100)}%
                  </div>
                  <div className="text-slate-500 tabular-nums">Score 55–100</div>
                </div>
                <div>
                  <div className="text-amber-400 font-medium">Medium Risk</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {Math.round((stats.medium / stats.total) * 100)}%
                  </div>
                  <div className="text-slate-500 tabular-nums">Score 25–54</div>
                </div>
                <div>
                  <div className="text-emerald-400 font-medium">Low Risk</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-100 tabular-nums">
                    {Math.round((stats.low / stats.total) * 100)}%
                  </div>
                  <div className="text-slate-500 tabular-nums">Score 0–24</div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Top Triggered Categories */}
        <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">Triggered Threat Categories</h2>
            <span className="text-xs text-slate-500">From saved scans</span>
          </div>

          {stats.topCategories.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              No risk categories triggered yet. Analyze suspicious links to track common patterns.
            </p>
          ) : (
            <ul className="space-y-3">
              {stats.topCategories.map((item) => (
                <li key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">{item.category}</span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {item.count} hit{item.count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all"
                      style={{ width: `${Math.max(8, (item.count / maxCategoryCount) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Scans Table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-100">Recent Scans</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer whitespace-nowrap"
            >
              View all history ({history.length})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0F1624]">
          {recentScans.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No recent scans. Enter a URL at the top of the dashboard to start your first inspection.
            </div>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-xs font-medium text-slate-400">
                  <th className="px-4 py-3">URL</th>
                  <th className="px-4 py-3">Registrable Host</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3">Scanned</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {recentScans.map((entry) => {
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
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Quiet secondary awareness cards */}
      <section className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('learn')}
          className="group flex items-start gap-4 rounded-lg border border-slate-800 bg-[#0F1624] p-5 text-left transition-colors hover:border-slate-700 hover:bg-slate-800/40 cursor-pointer"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800/70 text-blue-400">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 group-hover:text-blue-300">
              Learning Hub
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Explore what phishing is, common URL spoofing tricks, an interactive right-to-left
              domain reader, and practical online safety tips.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('practice')}
          className="group flex items-start gap-4 rounded-lg border border-slate-800 bg-[#0F1624] p-5 text-left transition-colors hover:border-slate-700 hover:bg-slate-800/40 cursor-pointer"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800/70 text-emerald-400">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100 group-hover:text-emerald-300">
                Practice Lab
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {completedScenarios} / 12 completed
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Test your instincts on 12 realistic email, SMS, Slack, and browser-hover scenarios
              backed by live detector scoring.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
