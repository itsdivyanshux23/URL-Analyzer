import { useState, type FormEvent, type RefObject } from 'react';
import { CheckCircle2, RotateCcw, Search, Shield } from 'lucide-react';
import { SAMPLE_URLS } from '../lib/analyzer';
import type { AnalysisResult, SignalSeverity } from '../lib/types';
import { AnatomyDissector } from './AnatomyDissector';
import { CopyButton, SeverityIndicator, getVerdictStyle } from './RiskUI';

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
  const VerdictIcon = verdictStyle?.Icon ?? Shield;

  const reportSummaryText = result
    ? `LinkLens Report\nURL (defanged): ${result.defangedUrl}\nRegistrable domain: ${
        result.parsed.registrableDomain || result.parsed.scheme
      }\nVerdict: ${result.verdictLabel} (${result.riskScore}/100)\nSignals:\n${result.signals
        .map((s) => `- [${s.severity.toUpperCase()}] ${s.title} (${s.weight >= 0 ? '+' : ''}${s.weight})`)
        .join('\n')}`
    : '';

  return (
    <div className="space-y-10">
      {/* Hero + Scanner Input */}
      <section className="space-y-6">
        <div className="max-w-3xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-[2.6rem] sm:leading-[1.12]">
            Inspect any link before you click.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Paste a suspicious URL — including defanged links like{' '}
            <code className="font-mono text-sm text-slate-800">hxxps://site[.]com</code> — to uncover
            hidden hosts, lookalike characters, and redirect traps safely offline. Links are never visited.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <label htmlFor="url-input" className="sr-only">
            URL to inspect
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition-colors focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="h-12 flex-1 sm:flex-none rounded-lg bg-blue-700 px-6 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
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
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </form>

        {/* Quick-load sample URLs (clean interactive text buttons, zero pill clutter) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span>Try an example:</span>
          {SAMPLE_URLS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleSampleClick(sample.url)}
              title={sample.hint}
              className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-blue-700 hover:decoration-blue-700 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* Analysis Report */}
      {result && !result.parsed.parseError && verdictStyle && (
        <div className="space-y-10" data-testid="analysis-report">
          {/* Primary Verdict Strip */}
          <section
            aria-labelledby="verdict-heading"
            className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${verdictStyle.bg} ${verdictStyle.border}`}
                >
                  <VerdictIcon className={`h-5 w-5 ${verdictStyle.text}`} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h2 id="verdict-heading" className={`text-xl font-bold ${verdictStyle.text}`}>
                      {result.verdictLabel}
                    </h2>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {result.signals.filter((s) => s.weight > 0).length} risk signal
                      {result.signals.filter((s) => s.weight > 0).length === 1 ? '' : 's'}
                      {result.parsed.wasDefanged ? ' · Normalized from defanged notation' : ''}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 max-w-2xl">
                    {result.summary}
                  </p>
                  <div className="pt-1 text-xs text-slate-500">
                    <span>Defanged safe copy:</span>
                    <code
                      className="mt-0.5 block max-w-full overflow-x-auto whitespace-nowrap font-mono text-slate-700 pb-0.5"
                      title={result.defangedUrl}
                    >
                      {result.defangedUrl}
                    </code>
                  </div>
                </div>
              </div>

              {/* Risk Score + Safe Copy Actions */}
              <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 shrink-0">
                <div className="min-w-[140px]">
                  <div className="text-xs text-slate-500">Risk score</div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span
                      data-testid="risk-score"
                      className={`font-mono text-3xl font-semibold tabular-nums ${verdictStyle.text}`}
                    >
                      {result.riskScore}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">/ 100</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-transform duration-300 origin-left ${verdictStyle.bar}`}
                      style={{ transform: `scaleX(${Math.max(0.03, result.riskScore / 100)})` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={result.defangedUrl} label="Copy defanged" />
                  <CopyButton text={reportSummaryText} label="Copy report" />
                </div>
              </div>
            </div>

            {/* 4-column flat hairline metrics strip inside verdict panel (no nested boxes) */}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-200 pt-5 lg:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500">True registrable host</dt>
                <dd
                  data-testid="registrable-domain"
                  className="mt-1 truncate font-mono text-sm font-medium text-slate-900"
                  title={result.parsed.registrableDomain || result.parsed.scheme}
                >
                  {result.parsed.isDangerousScheme
                    ? `${result.parsed.scheme}: (no host)`
                    : result.parsed.registrableDomain || result.parsed.hostname}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Subdomain depth</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {result.parsed.subdomainDepth}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">
                    {result.parsed.subdomainDepth === 1 ? 'level' : 'levels'}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Domain entropy</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {result.entropy.toFixed(2)}{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">bits/char</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Transport &amp; port</dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {result.parsed.scheme.toUpperCase()}
                  {result.parsed.port ? `:${result.parsed.port}` : ''}
                </dd>
              </div>
            </dl>
          </section>

          {/* Interactive URL Anatomy Dissector */}
          <AnatomyDissector
            segments={result.anatomy}
            brandMatch={result.brandMatch}
            registrableDomain={result.parsed.registrableDomain}
          />

          {/* Two-column Findings + Before You Click Checklist */}
          <div className="grid gap-10 border-t border-slate-200 pt-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            {/* Risk Signals List */}
            <section aria-labelledby="signals-heading" className="min-w-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
                <h2 id="signals-heading" className="text-lg font-semibold text-slate-900">
                  Detection Signals
                </h2>
                <div
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start"
                  role="tablist"
                  aria-label="Filter signals by severity"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'high', label: 'High' },
                      { id: 'medium', label: 'Medium' },
                      { id: 'positive', label: 'Checks' },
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
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSignals.length === 0 ? (
                <p className="border-t border-slate-200 py-8 text-sm text-slate-500">
                  No signals match this filter for the current URL.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 border-t border-b border-slate-200 bg-white">
                  {filteredSignals.map((signal) => (
                    <li key={signal.id} className="p-4 sm:px-5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                          <SeverityIndicator severity={signal.severity} />
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-xs text-slate-500">{signal.category}</span>
                        </div>
                        <span
                          className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                            signal.weight > 0
                              ? signal.severity === 'high'
                                ? 'text-red-700'
                                : 'text-amber-700'
                              : signal.weight < 0
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {signal.weight > 0 ? `+${signal.weight} pts` : signal.weight < 0 ? `${signal.weight} pts` : '0 pts'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{signal.title}</h3>
                      <p className="text-sm leading-relaxed text-slate-600">{signal.description}</p>
                      {signal.evidence && (
                        <div className="pt-0.5 text-xs text-slate-500 break-all">
                          Evidence:{' '}
                          <code className="font-mono text-slate-800">{signal.evidence}</code>
                        </div>
                      )}
                      <p className="pt-0.5 text-xs text-slate-700">
                        <span className="font-medium text-slate-900">Action:</span>{' '}
                        {signal.recommendation}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Practical Checklist Sidebar */}
            <aside aria-labelledby="checklist-heading" className="space-y-4">
              <h2 id="checklist-heading" className="text-lg font-semibold text-slate-900">
                Before You Click
              </h2>
              <ul className="divide-y divide-slate-200 border-t border-slate-200">
                {result.checklist.map((tip, index) => (
                  <li key={index} className="flex items-start gap-2.5 py-3 text-sm leading-relaxed text-slate-700">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-2 text-xs leading-relaxed text-slate-500">
                Heuristics catch structural tricks, impersonation, and obfuscation offline. Even a
                low-risk score cannot guarantee a newly registered or compromised site is safe — always
                verify unexpected requests.
              </p>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
