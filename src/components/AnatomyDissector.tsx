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
      ? 'bg-red-600 text-white border-red-500'
      : 'bg-red-500/10 text-red-200 border-red-500/30 hover:bg-red-500/20';
  }
  if (risk === 'caution') {
    return selected
      ? 'bg-amber-600 text-white border-amber-500'
      : 'bg-amber-500/10 text-amber-200 border-amber-500/30 hover:bg-amber-500/20';
  }
  return selected
    ? 'bg-blue-600 text-white border-blue-500'
    : 'bg-[#090D16] text-slate-200 border-slate-700 hover:bg-slate-800';
}

function getSegmentCaptionColor(risk: AnatomySegment['risk']) {
  if (risk === 'danger') return 'text-red-400';
  if (risk === 'caution') return 'text-amber-400';
  return 'text-slate-400';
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
    <section aria-labelledby="anatomy-heading" className="border-t border-slate-800 pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <div>
          <h2 id="anatomy-heading" className="text-lg font-semibold text-slate-100">
            URL Anatomy Breakdown
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Select any part of the URL to inspect what it controls and where deception can hide.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span>Normal</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-400 font-medium">Caution</span>
          <span aria-hidden="true">·</span>
          <span className="text-red-400 font-medium">High Risk</span>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-[#0F1624] p-4 sm:p-5">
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
                className={`group flex flex-col items-start rounded-md border px-3 py-2 text-left transition-colors cursor-pointer max-w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${getSegmentClasses(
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

        <div
          role="tabpanel"
          className="mt-5 grid gap-4 border-t border-slate-800 pt-5 sm:grid-cols-[1fr_auto] sm:items-start"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-100 text-sm">{activeSegment.label}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium ${
                  activeSegment.risk === 'danger'
                    ? 'text-red-400'
                    : activeSegment.risk === 'caution'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {activeSegment.risk === 'danger'
                  ? 'Deceptive / Risky'
                  : activeSegment.risk === 'caution'
                  ? 'Needs Verification'
                  : 'No Structural Anomaly'}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">
              {activeSegment.explanation}
            </p>
            <p className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-slate-400 max-w-2xl">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>{activeSegment.attackerTip}</span>
            </p>
          </div>
          <div className="text-xs text-slate-500 sm:text-right">
            <div>Selected text</div>
            <code className="mt-1 inline-block max-w-[260px] break-all font-mono text-xs text-slate-200">
              {activeSegment.value}
            </code>
          </div>
        </div>
      </div>

      {brandMatch && brandMatch.matchType !== 'exact_official' && (
        <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-4 sm:p-5">
          <div className="text-xs font-medium text-red-300">
            Brand impersonation comparison · {brandMatch.brandName}
          </div>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400">Observed link host</div>
              <code className="mt-0.5 block break-all font-mono text-sm font-semibold text-red-400">
                {brandMatch.matchType === 'subdomain_spoof' ? registrableDomain : brandMatch.observedHost}
              </code>
              {brandMatch.skeleton && (
                <div className="mt-1 font-mono text-xs text-red-300">
                  Visual skeleton: {brandMatch.skeleton}
                </div>
              )}
            </div>
            <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-500 sm:block" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400">Official {brandMatch.brandName} domain</div>
              <code className="mt-0.5 block break-all font-mono text-sm font-semibold text-emerald-400">
                {brandMatch.officialDomain}
              </code>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
