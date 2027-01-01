import { useEffect, useState } from 'react';
import { ArrowRight, Info } from 'lucide-react';
import type { AnatomySegment, BrandMatch } from '../lib/types';

interface AnatomyDissectorProps {
  segments: AnatomySegment[];
  brandMatch: BrandMatch | null;
  registrableDomain: string;
}

function getSegmentClasses(risk: AnatomySegment['risk'], selected: boolean) {
  if (risk === 'danger') {
    return selected
      ? 'bg-red-600 text-white border-red-700'
      : 'bg-red-50 text-red-900 border-red-200 hover:bg-red-100';
  }
  if (risk === 'caution') {
    return selected
      ? 'bg-amber-600 text-white border-amber-700'
      : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100';
  }
  return selected
    ? 'bg-slate-900 text-white border-slate-900'
    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100';
}

function getSegmentCaptionColor(risk: AnatomySegment['risk']) {
  if (risk === 'danger') return 'text-red-700';
  if (risk === 'caution') return 'text-amber-700';
  return 'text-slate-500';
}

export function AnatomyDissector({ segments, brandMatch, registrableDomain }: AnatomyDissectorProps) {
  const defaultSegment =
    segments.find((s) => s.risk === 'danger') ??
    segments.find((s) => s.kind === 'domain') ??
    segments[0];
  const [selectedId, setSelectedId] = useState<string>(defaultSegment?.id ?? '');

  useEffect(() => {
    const next =
      segments.find((s) => s.risk === 'danger') ??
      segments.find((s) => s.kind === 'domain') ??
      segments[0];
    setSelectedId(next?.id ?? '');
  }, [segments]);

  if (segments.length === 0) return null;

  const activeSegment = segments.find((s) => s.id === selectedId) ?? segments[0];

  return (
    <section aria-labelledby="anatomy-heading" className="border-t border-slate-200 pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div>
          <h2 id="anatomy-heading" className="text-lg font-semibold text-slate-900">
            URL Anatomy Breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Select any part of the link below to inspect what it controls and what to watch for.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span>Normal</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700 font-medium">Caution</span>
          <span aria-hidden="true">·</span>
          <span className="text-red-700 font-medium">High Risk</span>
        </div>
      </div>

      {/* Interactive tokenized URL strip */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-stretch gap-2" role="tablist" aria-label="URL segments">
          {segments.map((seg) => {
            const isSelected = seg.id === activeSegment.id;
            return (
              <button
                key={seg.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(seg.id)}
                className={`group flex flex-col items-start rounded-md border px-3 py-2 text-left transition-colors cursor-pointer max-w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${getSegmentClasses(
                  seg.risk,
                  isSelected
                )}`}
              >
                <span
                  className={`text-[11px] font-medium leading-tight whitespace-nowrap ${
                    isSelected ? 'text-white/85' : getSegmentCaptionColor(seg.risk)
                  }`}
                >
                  {seg.label}
                </span>
                <span className="mt-1 font-mono text-xs sm:text-sm font-medium break-all leading-snug">
                  {seg.value}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active segment detail explanation — separated by hairline rule, no nested card box */}
        <div
          role="tabpanel"
          className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-[1fr_auto] sm:items-start"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-900 text-sm">{activeSegment.label}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium ${
                  activeSegment.risk === 'danger'
                    ? 'text-red-700'
                    : activeSegment.risk === 'caution'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {activeSegment.risk === 'danger'
                  ? 'Deceptive / Risky'
                  : activeSegment.risk === 'caution'
                  ? 'Needs Verification'
                  : 'No Structural Anomaly'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 max-w-2xl">
              {activeSegment.explanation}
            </p>
            <p className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-slate-600 max-w-2xl">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{activeSegment.attackerTip}</span>
            </p>
          </div>
          <div className="text-xs text-slate-500 sm:text-right">
            <div>Selected text</div>
            <code className="mt-1 inline-block max-w-[260px] break-all font-mono text-xs text-slate-900">
              {activeSegment.value}
            </code>
          </div>
        </div>
      </div>

      {/* Lookalike vs Official Brand Comparison (when impersonation is detected) */}
      {brandMatch && brandMatch.matchType !== 'exact_official' && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50/60 p-4 sm:p-5">
          <div className="text-xs font-medium text-red-800">
            Brand impersonation comparison · {brandMatch.brandName}
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-600">Observed link host</div>
              <code className="mt-0.5 block break-all font-mono text-sm font-semibold text-red-700">
                {brandMatch.matchType === 'subdomain_spoof' ? registrableDomain : brandMatch.observedHost}
              </code>
              {brandMatch.skeleton && (
                <div className="mt-1 font-mono text-xs text-red-800">
                  Visual skeleton: {brandMatch.skeleton}
                </div>
              )}
            </div>
            <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-600">Official {brandMatch.brandName} domain</div>
              <code className="mt-0.5 block break-all font-mono text-sm font-semibold text-emerald-700">
                {brandMatch.officialDomain}
              </code>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
