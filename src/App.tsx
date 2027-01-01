import { useCallback, useEffect, useRef, useState } from 'react';
import { BatchScanView } from './components/BatchScanView';
import { HistoryView } from './components/HistoryView';
import { InspectorView } from './components/InspectorView';
import { PracticeLabView } from './components/PracticeLabView';
import { MobileNavBar, TopBar, type AppTab } from './components/TopBar';
import { SAMPLE_URLS, analyzeUrl } from './lib/analyzer';
import {
  defaultPracticeProgress,
  loadHistory,
  loadPracticeProgress,
  prependHistoryEntry,
  saveHistory,
  savePracticeProgress,
} from './lib/storage';
import type { AnalysisResult, HistoryEntry, PracticeProgress, PracticeScenario } from './lib/types';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('inspector');
  const [inputUrl, setInputUrl] = useState<string>(SAMPLE_URLS[0].url);
  const [result, setResult] = useState<AnalysisResult | null>(() => analyzeUrl(SAMPLE_URLS[0].url));
  const [error, setError] = useState<string>('');
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [practiceProgress, setPracticeProgress] = useState<PracticeProgress>(() =>
    loadPracticeProgress()
  );

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    savePracticeProgress(practiceProgress);
  }, [practiceProgress]);

  const handleAnalyze = useCallback((rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setError('Enter a URL or web address to inspect.');
      setResult(null);
      return;
    }

    const analysis = analyzeUrl(trimmed);
    if (analysis.parsed.parseError && !analysis.parsed.isDangerousScheme) {
      setError(analysis.parsed.parseError);
      setResult(null);
      return;
    }

    setError('');
    setResult(analysis);
    setHistory((prev) => prependHistoryEntry(prev, analysis));
  }, []);

  const handleInspectFromElsewhere = useCallback(
    (url: string) => {
      setActiveTab('inspector');
      setInputUrl(url);
      handleAnalyze(url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleAnalyze]
  );

  const handlePrimaryAction = useCallback(() => {
    setActiveTab('inspector');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 60);
  }, []);

  const handleReset = useCallback(() => {
    setInputUrl('');
    setError('');
    setResult(null);
    inputRef.current?.focus();
  }, []);

  const handleSaveBatchToHistory = useCallback((results: AnalysisResult[]) => {
    setHistory((prev) => {
      let next = prev;
      // Add in reverse so first item in batch ends up at top
      for (let i = results.length - 1; i >= 0; i--) {
        next = prependHistoryEntry(next, results[i]);
      }
      return next;
    });
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const handleAnswerScenario = useCallback(
    (scenario: PracticeScenario, chosen: 'phishing' | 'legitimate') => {
      const correct = chosen === scenario.expectedVerdict;
      setPracticeProgress((prev) => {
        const alreadyAnswered = Boolean(prev.answered[scenario.id]);
        const nextStreak = alreadyAnswered
          ? prev.currentStreak
          : correct
          ? prev.currentStreak + 1
          : 0;
        const nextBest = Math.max(prev.bestStreak, nextStreak);
        return {
          answered: {
            ...prev.answered,
            [scenario.id]: {
              chosen,
              correct,
              answeredAt: new Date().toISOString(),
            },
          },
          currentStreak: nextStreak,
          bestStreak: nextBest,
        };
      });
    },
    []
  );

  const handleResetPractice = useCallback(() => {
    setPracticeProgress(defaultPracticeProgress());
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onPrimaryAction={handlePrimaryAction}
      />
      <MobileNavBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {activeTab === 'inspector' && (
          <InspectorView
            inputUrl={inputUrl}
            onChangeInput={(val) => {
              setInputUrl(val);
              if (error) setError('');
            }}
            onAnalyze={handleAnalyze}
            result={result}
            error={error}
            onReset={handleReset}
            inputRef={inputRef}
          />
        )}

        {activeTab === 'batch' && (
          <BatchScanView
            onInspectUrl={handleInspectFromElsewhere}
            onSaveBatchToHistory={handleSaveBatchToHistory}
          />
        )}

        {activeTab === 'practice' && (
          <PracticeLabView
            progress={practiceProgress}
            onAnswerScenario={handleAnswerScenario}
            onResetProgress={handleResetPractice}
            onInspectUrl={handleInspectFromElsewhere}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            entries={history}
            onInspectUrl={handleInspectFromElsewhere}
            onDeleteEntry={handleDeleteHistory}
            onClearAll={handleClearHistory}
            onGoToInspector={handlePrimaryAction}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>LinkLens · Client-side phishing URL awareness and inspection</span>
          <span>All checks run locally in your browser. Submitted URLs are never visited.</span>
        </div>
      </footer>
    </div>
  );
}
