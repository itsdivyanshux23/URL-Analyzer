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
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Practice Lab
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Examine realistic messages and decide whether each link is phishing or legitimate before
            checking the structural breakdown.
          </p>
        </div>

        {totalAnswered > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            {confirmReset ? (
              <>
                <span className="text-xs text-slate-400">Reset all progress?</span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset progress
              </button>
            )}
          </div>
        )}
      </div>

      <dl className="grid grid-cols-2 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#0F1624] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        <div className="p-4">
          <dt className="text-xs text-slate-400">Completed</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {totalAnswered}
            <span className="text-sm font-normal text-slate-500"> / {PRACTICE_SCENARIOS.length}</span>
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-400">Accuracy</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {totalAnswered > 0 ? `${accuracy}%` : '—'}
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-400">Current streak</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {progress.currentStreak}
          </dd>
        </div>
        <div className="p-4">
          <dt className="text-xs text-slate-400">Best streak</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
            {progress.bestStreak}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1624] p-1"
          role="tablist"
          aria-label="Filter scenarios by difficulty"
        >
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((level) => (
            <button
              key={level}
              type="button"
              role="tab"
              aria-selected={difficulty === level}
              onClick={() => handleSelectDifficulty(level)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficulty === level
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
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

      <article className="rounded-lg border border-slate-800 bg-[#0F1624] overflow-hidden">
        <div className="border-b border-slate-800 bg-slate-900/60 px-5 py-4 space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">{current.title}</h2>
            <span className="text-xs text-slate-400">From: {current.sender}</span>
          </div>
          {current.subject && (
            <div className="text-xs text-slate-400">
              Subject: <span className="font-medium text-slate-200">{current.subject}</span>
            </div>
          )}
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">{current.message}</p>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">
              Link destination preview (safe, non-clickable)
            </div>
            <div className="rounded-md border border-slate-700 bg-[#090D16] px-4 py-2.5 font-mono text-sm text-slate-100 break-all select-all">
              {current.url}
            </div>
          </div>

          {!answerRecord && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                aria-expanded={showHint}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {showHint ? 'Hide clue' : 'Show clue'}
              </button>
              {showHint && (
                <p className="text-xs leading-relaxed text-slate-400 max-w-2xl">{current.hint}</p>
              )}
            </div>
          )}

          {!answerRecord ? (
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onAnswerScenario(current, 'phishing')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-5 py-3 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/20 cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                Phishing / Suspicious
              </button>
              <button
                type="button"
                onClick={() => onAnswerScenario(current, 'legitimate')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-5 py-3 text-sm font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Legitimate / Safe
              </button>
            </div>
          ) : (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex items-center gap-2 text-sm font-semibold ${
                    answerRecord.correct ? 'text-emerald-400' : 'text-red-400'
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
                <span className="text-xs text-slate-400">
                  Technique: <span className="font-medium text-slate-200">{current.techniqueLabel}</span>
                </span>
              </div>

              <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">{current.takeaway}</p>

              {liveAnalysis && (
                <div className="text-xs text-slate-400 tabular-nums">
                  True registrable host:{' '}
                  <code className="font-mono text-slate-100">
                    {liveAnalysis.parsed.registrableDomain || liveAnalysis.parsed.hostname}
                  </code>
                  <span aria-hidden="true"> · </span>
                  Detector score:{' '}
                  <span className="font-mono font-medium text-slate-100">
                    {liveAnalysis.riskScore}/100 ({liveAnalysis.verdictLabel})
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 cursor-pointer"
                >
                  {safeIndex + 1 < scenarios.length ? 'Next Scenario' : 'Review Scenarios'}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onInspectUrl(current.url)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
                >
                  Open in Inspector
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </article>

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
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : rec
                  ? rec.correct
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20'
                  : 'border-slate-700 bg-[#0F1624] text-slate-400 hover:bg-slate-800 hover:text-slate-100'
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
