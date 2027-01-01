import { analyzeUrl } from './analyzer';
import type { AnalysisResult, HistoryEntry, PracticeProgress } from './types';

const HISTORY_KEY = 'linklens_scan_history_v2';
const PRACTICE_KEY = 'linklens_practice_progress_v1';
const MAX_HISTORY_ITEMS = 100;

const INITIAL_DEMO_URLS: Array<{ url: string; minutesAgo: number }> = [
  { url: 'https://paypal.com.account-verify.top/signin?redirect=https://secure-drop.example', minutesAgo: 12 },
  { url: 'https://аpple.com/icloud/verify-billing', minutesAgo: 46 },
  { url: 'https://bit.ly/3x9ClaimPrize', minutesAgo: 118 },
  { url: 'https://github.com/login', minutesAgo: 215 },
  { url: 'http://2130706433/admin/login.php', minutesAgo: 340 },
  { url: 'https://aws.amazon.com/billing/', minutesAgo: 490 },
];

export function createHistoryEntry(result: AnalysisResult): HistoryEntry {
  const positiveCategories = Array.from(
    new Set(result.signals.filter((s) => s.weight > 0).map((s) => s.category))
  );
  return {
    id: result.id,
    rawInput: result.rawInput.trim(),
    registrableDomain: result.parsed.registrableDomain || result.parsed.hostname || result.parsed.scheme,
    riskScore: result.riskScore,
    verdict: result.verdict,
    verdictLabel: result.verdictLabel,
    topSignalTitle: result.signals.find((s) => s.weight > 0)?.title ?? 'Clean domain structure',
    topCategories: positiveCategories,
    analyzedAt: result.analyzedAt,
  };
}

export function buildSeedHistory(): HistoryEntry[] {
  const now = Date.now();
  return INITIAL_DEMO_URLS.map((item, idx) => {
    const result = analyzeUrl(item.url);
    const entry = createHistoryEntry(result);
    return {
      ...entry,
      id: `seed_${idx}_${entry.id}`,
      analyzedAt: new Date(now - item.minutesAgo * 60 * 1000).toISOString(),
    };
  });
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (raw === null) {
      // Seed realistic sample scans on very first launch so Dashboard is immediately rich & demonstrable
      const seeded = buildSeedHistory();
      saveHistory(seeded);
      return seeded;
    }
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
