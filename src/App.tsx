import { useCallback, useEffect, useRef, useState } from 'react';
import { BatchScanView } from './components/BatchScanView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { InspectorView } from './components/InspectorView';
import { LearningHubView } from './components/LearningHubView';
import { PracticeLabView } from './components/PracticeLabView';
import { SidebarLayout, type AppTab } from './components/SidebarLayout';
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
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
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

  const handleNewScanClick = useCallback(() => {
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
    <SidebarLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onQuickScanClick={handleNewScanClick}
      historyCount={history.length}
    >
      {activeTab === 'dashboard' && (
        <DashboardView
          history={history}
          practiceProgress={practiceProgress}
          onScanUrl={handleInspectFromElsewhere}
          onInspectUrl={handleInspectFromElsewhere}
          onNavigate={setActiveTab}
        />
      )}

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

      {activeTab === 'history' && (
        <HistoryView
          entries={history}
          onInspectUrl={handleInspectFromElsewhere}
          onDeleteEntry={handleDeleteHistory}
          onClearAll={handleClearHistory}
          onGoToInspector={handleNewScanClick}
        />
      )}

      {activeTab === 'learn' && (
        <LearningHubView
          onInspectUrl={handleInspectFromElsewhere}
          onGoToPractice={() => setActiveTab('practice')}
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
    </SidebarLayout>
  );
}
