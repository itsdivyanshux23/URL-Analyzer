import type { AnalysisResult, HistoryEntry, PracticeProgress } from './types';

const HISTORY_KEY = 'linklens_scan_history_v1';
const PRACTICE_KEY = 'linklens_practice_progress_v1';
const MAX_HISTORY_ITEMS = 100;

export function createHistoryEntry(result: AnalysisResult): HistoryEntry {
  return {
    id: result.id,
    rawInput: result.rawInput.trim(),
    registrableDomain: result.parsed.registrableDomain || result.parsed.hostname || result.parsed.scheme,
    riskScore: result.riskScore,
    verdict: result.verdict,
    verdictLabel: result.verdictLabel,
    topSignalTitle: result.signals.find((s) => s.weight > 0)?.title ?? 'Clean structure',
    analyzedAt: result.analyzedAt,
  };
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function prependHistoryEntry(entries: HistoryEntry[], result: AnalysisResult): HistoryEntry[] {
  const newEntry = createHistoryEntry(result);
  const deduped = entries.filter((item) => item.rawInput.toLowerCase() !== newEntry.rawInput.toLowerCase());
  return [newEntry, ...deduped].slice(0, MAX_HISTORY_ITEMS);
}

export function defaultPracticeProgress(): PracticeProgress {
  return {
    answered: {},
    currentStreak: 0,
    bestStreak: 0,
  };
}

export function loadPracticeProgress(): PracticeProgress {
  try {
    const raw = window.localStorage.getItem(PRACTICE_KEY);
    if (!raw) return defaultPracticeProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultPracticeProgress();
    return {
      answered: parsed.answered && typeof parsed.answered === 'object' ? parsed.answered : {},
      currentStreak: typeof parsed.currentStreak === 'number' ? parsed.currentStreak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return defaultPracticeProgress();
  }
}

export function savePracticeProgress(progress: PracticeProgress): void {
  try {
    window.localStorage.setItem(PRACTICE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
