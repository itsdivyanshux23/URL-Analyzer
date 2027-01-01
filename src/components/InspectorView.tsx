import { useState, type FormEvent, type RefObject } from 'react';
import { CheckCircle2, FileDown, RotateCcw, Search } from 'lucide-react';
import { SAMPLE_URLS } from '../lib/analyzer';
import { exportAnalysisReportPdf } from '../lib/pdfExport';
import type { AnalysisResult, SignalSeverity } from '../lib/types';
import { AnatomyDissector } from './AnatomyDissector';
import { CopyButton, RiskGauge, SeverityIndicator, getVerdictStyle } from './RiskUI';

interface InspectorViewProps {
  inputUrl: string;
  onChangeInput: (value: string) => void;
  onAnalyze: (url: string) => void;
  result: AnalysisResult | null;
  error: string;
  onReset: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

type SignalFilter = 'all' | 'high' | 'medium' | 'positive';

export function InspectorView({
  inputUrl,
  onChangeInput,
  onAnalyze,
  result,
  error,
  onReset,
  inputRef,
}: InspectorViewProps) {
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('all');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSignalFilter('all');
    onAnalyze(inputUrl);
  };

  const handleSampleClick = (sampleUrl: string) => {
    setSignalFilter('all');
    onChangeInput(sampleUrl);
    onAnalyze(sampleUrl);
  };

  const filteredSignals = (result?.signals ?? []).filter((s) => {
    if (signalFilter === 'all') return true;
    if (signalFilter === 'positive') return s.severity === 'positive' || s.severity === 'low';
    return s.severity === (signalFilter as SignalSeverity);
  });

  const verdictStyle = result ? getVerdictStyle(result.verdict) : null;
  const maxCategoryAbs = Math.max(
    1,
    ...(result?.categoryScores ?? []).map((c) => Math.abs(c.points))
  );

  const reportSummaryText = result
    ? `LinkLens Security Report\nURL (defanged): ${result.defangedUrl}\nRegistrable domain: ${
        result.parsed.registrableDomain || result.parsed.scheme
      }\nClassification: ${result.verdictLabel} (${result.riskScore}/100)\nChecks:\n${result.signals
        .map((s) => `- [${s.severity.toUpperCase()}] ${s.title} (${s.weight >= 0 ? '+' : ''}${s.weight} pts)`)
        .join('\n')}`
    : '';

  return (
    <div className="space-y-8">
      {/* Scanner Bar */}
      <section className="space-y-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            URL Security Inspector
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Inspect any URL — including defanged links like{' '}
            <code className="font-mono text-slate-200">hxxps://site[.]com</code> — for domain
            spoofing, obfuscated IPs, unusual ports, redirect traps, and brand impersonation.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
          <label htmlFor="url-input" className="sr-only">
            URL to inspect
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="url-input"
                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={inputUrl}
                onChange={(e) => onChangeInput(e.target.value)}
                placeholder="Paste a URL to inspect (e.g. https://paypal.com.account-verify.top/signin)"
                className="h-12 w-full rounded-lg border border-slate-700 bg-[#0F1624] pl-10 pr-4 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="h-12 flex-1 sm:flex-none rounded-lg bg-blue-600 px-6 text-sm font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              >
                Analyze Link
              </button>
              {inputUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setSignalFilter('all');
                    onReset();
                  }}
                  aria-label="Clear URL input"
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-700 bg-[#0F1624] px-3.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-red-400">
              {error}
            </p>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span>Sample cases:</span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleSampleClick(sample.url)}
              title={sample.hint}
              className="font-medium text-slate-300 underline decoration-slate-700 underline-offset-4 transition-colors hover:text-blue-400 hover:decoration-blue-400 whitespace-nowrap cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* Results Panel */}
      {result && !result.parsed.parseError && verdictStyle && (
        <div className="space-y-8" data-testid="analysis-report">
          {/* Primary Verdict + Radial Gauge */}
          <section
            aria-labelledby="verdict-heading"
            className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 sm:p-6"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center min-w-0 flex-1">
                <RiskGauge score={result.riskScore} verdict={result.verdict} />

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 id="verdict-heading" className={`text-2xl font-bold ${verdictStyle.text}`}>
                      {result.verdictLabel}
                    </h2>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {result.signals.filter((s) => s.weight > 0).length} flagged check
                      {result.signals.filter((s) => s.weight > 0).length === 1 ? '' : 's'}
                      {result.parsed.wasDefanged ? ' · Defanged notation normalized' : ''}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">
                    {result.summary}
                  </p>
                  <div className="pt-1 text-xs text-slate-500">
                    <span>Defanged safe copy:</span>
                    <code
                      className="mt-1 block max-w-full overflow-x-auto whitespace-nowrap rounded border border-slate-800 bg-[#090D16] px-2.5 py-1.5 font-mono text-slate-200"
                      title={result.defangedUrl}
                    >
                      {result.defangedUrl}
                    </code>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4 lg:flex-col lg:items-stretch lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 shrink-0">
                <button
                  type="button"
                  onClick={() => exportAnalysisReportPdf(result)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                >
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Export PDF Report
                </button>
                <CopyButton text={result.defangedUrl} label="Copy defanged" className="justify-center" />
                <CopyButton text={reportSummaryText} label="Copy summary" className="justify-center" />
              </div>
            </div>

            {/* 4-column structure summary */}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-800 pt-5 lg:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">True registrable host</dt>
                <dd
                  data-testid="registrable-domain"
                  className="mt-1 truncate font-mono text-sm font-medium text-slate-100"
                  title={result.parsed.registrableDomain || result.parsed.scheme}
                >
                  {result.parsed.isDangerousScheme
                    ? `${result.parsed.scheme}: (no host)`
                    : result.parsed.registrableDomain || result.parsed.hostname}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Subdomain depth</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
                  {result.parsed.subdomainDepth}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">
                    {result.parsed.subdomainDepth === 1 ? 'level' : 'levels'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Domain entropy</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
                  {result.entropy.toFixed(2)}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">bits/char</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Transport &amp; port</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
                  {result.parsed.scheme.toUpperCase()}
                  {result.parsed.port ? `:${result.parsed.port}` : ''}
                </dd>
              </div>
            </dl>
          </section>

          {/* Interactive Score Breakdown by Category */}
          {result.categoryScores.length > 0 && (
            <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-100">Risk Score Breakdown</h2>
                <span className="text-xs text-slate-500">Contribution by detection category (clamped 0–100)</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.categoryScores.map((cat) => {
                  const isTrust = cat.points < 0;
                  const pct = Math.max(8, (Math.abs(cat.points) / maxCategoryAbs) * 100);
                  return (
                    <div key={cat.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 font-medium">{cat.category}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isTrust ? 'text-emerald-400' : cat.points >= 30 ? 'text-red-400' : 'text-amber-400'
                          }`}
                        >
                          {cat.points > 0 ? `+${cat.points}` : cat.points} pts
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            isTrust ? 'bg-emerald-500' : cat.points >= 30 ? 'bg-red-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Interactive URL Anatomy Dissector */}
          <AnatomyDissector
            segments={result.anatomy}
            brandMatch={result.brandMatch}
            registrableDomain={result.parsed.registrableDomain}
          />

          {/* Individual Checks + Recommendations Sidebar */}
          <div className="grid gap-8 border-t border-slate-800 pt-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <section aria-labelledby="signals-heading" className="min-w-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
                <h2 id="signals-heading" className="text-lg font-semibold text-slate-100">
                  Individual Security Checks
                </h2>
                <div
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1624] p-1 self-start"
                  role="tablist"
                  aria-label="Filter security checks"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'high', label: 'High' },
                      { id: 'medium', label: 'Medium' },
                      { id: 'positive', label: 'Passed' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={signalFilter === tab.id}
                      onClick={() => setSignalFilter(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        signalFilter === tab.id
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSignals.length === 0 ? (
                <p className="border-t border-slate-800 py-8 text-sm text-slate-500">
                  No checks match this filter for the current URL.
                </p>
              ) : (
                <ul className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0F1624] overflow-hidden">
                  {filteredSignals.map((signal) => (
                    <li key={signal.id} className="p-4 sm:px-5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                          <SeverityIndicator severity={signal.severity} />
                          <span aria-hidden="true" className="text-slate-700">
                            ·
                          </span>
                          <span className="text-xs text-slate-400">{signal.category}</span>
                        </div>
                        <span
                          className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            signal.weight > 0
                              ? signal.severity === 'high'
                                ? 'text-red-400'
                                : 'text-amber-400'
                              : signal.weight < 0
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {signal.weight > 0
                            ? `+${signal.weight} pts`
                            : signal.weight < 0
                            ? `${signal.weight} pts`
                            : '0 pts'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-100">{signal.title}</h3>
                      <p className="text-sm leading-relaxed text-slate-400">{signal.description}</p>
                      {signal.evidence && (
                        <div className="pt-0.5 text-xs text-slate-500 break-all">
                          Evidence:{' '}
                          <code className="font-mono text-slate-200">{signal.evidence}</code>
                        </div>
                      )}
                      <p className="pt-0.5 text-xs text-slate-300">
                        <span className="font-medium text-slate-100">Recommendation:</span>{' '}
                        {signal.recommendation}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <aside aria-labelledby="checklist-heading" className="space-y-4">
              <h2 id="checklist-heading" className="text-lg font-semibold text-slate-100">
                Recommended Actions
              </h2>
              <ul className="divide-y divide-slate-800 border-t border-slate-800">
                {result.checklist.map((tip, index) => (
                  <li key={index} className="flex items-start gap-2.5 py-3 text-sm leading-relaxed text-slate-300">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-400"
                      aria-hidden="true"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-xs leading-relaxed text-slate-500">
                Heuristic scoring flags structural spoofing and obfuscation locally. Because newly
                registered or compromised sites can appear structurally clean, always verify
                unexpected login or payment requests.
              </p>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
