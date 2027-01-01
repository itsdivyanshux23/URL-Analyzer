import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { analyzeUrl } from '../lib/analyzer';
import { PRACTICE_SCENARIOS } from '../lib/practiceScenarios';
import type { PracticeProgress, PracticeScenario } from '../lib/types';

interface PracticeLabViewProps {
  progress: PracticeProgress;
  onAnswerScenario: (scenario: PracticeScenario, chosen: 'phishing' | 'legitimate') => void;
  onResetProgress: () => void;
  onInspectUrl: (url: string) => void;
}

type DifficultyFilter = 'All' | PracticeScenario['difficulty'];

export function PracticeLabView({
  progress,
  onAnswerScenario,
  onResetProgress,
  onInspectUrl,
}: PracticeLabViewProps) {
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const scenarios = useMemo(() => {
    if (difficulty === 'All') return PRACTICE_SCENARIOS;
    return PRACTICE_SCENARIOS.filter((s) => s.difficulty === difficulty);
  }, [difficulty]);

  const safeIndex = Math.min(activeIndex, Math.max(0, scenarios.length - 1));
  const current = scenarios[safeIndex];
  const answerRecord = current ? progress.answered[current.id] : undefined;

  const liveAnalysis = useMemo(() => {
    if (!current || !answerRecord) return null;
    return analyzeUrl(current.url);
  }, [current, answerRecord]);

  const totalAnswered = Object.keys(progress.answered).length;
  const totalCorrect = Object.values(progress.answered).filter((a) => a.correct).length;
  const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const handleSelectDifficulty = (next: DifficultyFilter) => {
    setDifficulty(next);
    setActiveIndex(0);
    setShowHint(false);
  };

  const handleNext = () => {
    setShowHint(false);
    if (safeIndex + 1 < scenarios.length) {
      setActiveIndex(safeIndex + 1);
    } else {
      // Jump to first unanswered if any, otherwise cycle to 0
      const unansweredIdx = scenarios.findIndex((s) => !progress.answered[s.id]);
      setActiveIndex(unansweredIdx >= 0 ? unansweredIdx : 0);
    }
  };

  const handleConfirmReset = () => {
    onResetProgress();
    setConfirmReset(false);
    setActiveIndex(0);
    setShowHint(false);
  };

  if (!current) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Practice Lab
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Examine realistic messages and decide whether each link is phishing or legitimate before
            checking the structural breakdown.
          </p>
        </div>

        {/* Inline reset confirmation (no window.confirm) */}
        {totalAnswered > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            {confirmReset ? (
              <>
                <span className="text-xs text-slate-600">Reset all progress?</span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset progress
              </button>
            )}
          </div>
        )}
      </div>

      {/* Flat progress & stats row */}
      <dl className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        <div className="p-4">
          <dt className="text-xs text-slate-500">Completed</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalAnswered}
            <span className="text-sm font-normal text-slate-500"> / {PRACTICE_SCENARIOS.length}</span>
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-500">Accuracy</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalAnswered > 0 ? `${accuracy}%` : '—'}
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-500">Current streak</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {progress.currentStreak}
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-500">Best streak</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {progress.bestStreak}
          </dd>
        </div>
      </dl>

      {/* Difficulty filter + Scenario counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Filter scenarios by difficulty">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((level) => (
            <button
              key={level}
              type="button"
              role="tab"
              aria-selected={difficulty === level}
              onClick={() => handleSelectDifficulty(level)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === level
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {level}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          Scenario {safeIndex + 1} of {scenarios.length} · {current.difficulty} · {current.channel}
        </div>
      </div>

      {/* Main Scenario Card */}
      <article className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {/* Simulated message header */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-4 space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">{current.title}</h2>
            <span className="text-xs text-slate-500">From: {current.sender}</span>
          </div>
          {current.subject && (
            <div className="text-xs text-slate-600">
              Subject: <span className="font-medium text-slate-800">{current.subject}</span>
            </div>
          )}
        </div>

        {/* Message body + non-clickable link preview */}
        <div className="p-5 space-y-4">
          <p className="text-sm leading-relaxed text-slate-700 max-w-2xl">{current.message}</p>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">Link destination preview (safe, non-clickable)</div>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-sm text-slate-900 break-all select-all">
              {current.url}
            </div>
          </div>

          {/* Hint toggle */}
          {!answerRecord && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                aria-expanded={showHint}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {showHint ? 'Hide clue' : 'Show clue'}
              </button>
              {showHint && (
                <p className="text-xs leading-relaxed text-slate-600 max-w-2xl">{current.hint}</p>
              )}
            </div>
          )}

          {/* Decision controls */}
          {!answerRecord ? (
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onAnswerScenario(current, 'phishing')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-800 transition-colors hover:bg-red-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                Phishing / Suspicious
              </button>
              <button
                type="button"
                onClick={() => onAnswerScenario(current, 'legitimate')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Legitimate / Safe
              </button>
            </div>
          ) : (
            /* Revealed Explanation */
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex items-center gap-2 text-sm font-semibold ${
                    answerRecord.correct ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {answerRecord.correct ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Correct call</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Not quite — this link is{' '}
                        {current.expectedVerdict === 'phishing' ? 'phishing / suspicious' : 'legitimate'}
                      </span>
                    </>
                  )}
                </div>
                <span className="text-xs text-slate-500">
                  Technique: <span className="font-medium text-slate-800">{current.techniqueLabel}</span>
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-700 max-w-2xl">{current.takeaway}</p>

              {liveAnalysis && (
                <div className="text-xs text-slate-600 tabular-nums">
                  True registrable host:{' '}
                  <code className="font-mono text-slate-900">
                    {liveAnalysis.parsed.registrableDomain || liveAnalysis.parsed.hostname}
                  </code>
                  <span aria-hidden="true"> · </span>
                  Detector score:{' '}
                  <span className="font-mono font-medium text-slate-900">
                    {liveAnalysis.riskScore}/100 ({liveAnalysis.verdictLabel})
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 cursor-pointer"
                >
                  {safeIndex + 1 < scenarios.length ? 'Next Scenario' : 'Review Scenarios'}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onInspectUrl(current.url)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  Open in Inspector
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </article>

      {/* Scenario jump strip */}
      <nav aria-label="Jump to scenario" className="flex flex-wrap gap-1.5">
        {scenarios.map((s, idx) => {
          const rec = progress.answered[s.id];
          const isCurrent = idx === safeIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setShowHint(false);
              }}
              aria-label={`Scenario ${idx + 1}: ${s.title}${rec ? (rec.correct ? ' (answered correctly)' : ' (answered incorrectly)') : ''}`}
              aria-current={isCurrent ? 'step' : undefined}
              className={`h-8 min-w-[32px] rounded-md border px-2 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                isCurrent
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : rec
                  ? rec.correct
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
