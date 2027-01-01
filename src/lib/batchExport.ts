import type { AnalysisResult, HistoryEntry } from './types';

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before quoting a CSV field.
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function resultsToCsv(results: AnalysisResult[]): string {
  const headers = [
    'URL',
    'Defanged URL',
    'Registrable Domain',
    'Verdict',
    'Risk Score',
    'Top Signal',
    'Signal Count',
    'Analyzed At',
  ];
  const rows = results.map((r) => [
    sanitizeCsvCell(r.rawInput),
    sanitizeCsvCell(r.defangedUrl),
    sanitizeCsvCell(r.parsed.registrableDomain || 'N/A'),
    sanitizeCsvCell(r.verdictLabel),
    sanitizeCsvCell(r.riskScore),
    sanitizeCsvCell(r.signals.find((s) => s.weight > 0)?.title ?? 'None'),
    sanitizeCsvCell(r.signals.filter((s) => s.weight > 0).length),
    sanitizeCsvCell(r.analyzedAt),
  ]);
  return [headers.map(sanitizeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export function historyToCsv(entries: HistoryEntry[]): string {
  const headers = ['URL', 'Registrable Domain', 'Verdict', 'Risk Score', 'Top Signal', 'Analyzed At'];
  const rows = entries.map((e) => [
    sanitizeCsvCell(e.rawInput),
    sanitizeCsvCell(e.registrableDomain || 'N/A'),
    sanitizeCsvCell(e.verdictLabel),
    sanitizeCsvCell(e.riskScore),
    sanitizeCsvCell(e.topSignalTitle),
    sanitizeCsvCell(e.analyzedAt),
  ]);
  return [headers.map(sanitizeCsvCell).join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export function parseBatchInput(text: string, maxItems = 200): string[] {
  const lines = text
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  // Handle simple CSV lines by extracting the first cell cleanly
  const extracted = lines.map((line) => {
    if (line.startsWith('"')) {
      const endQuote = line.indexOf('"', 1);
      if (endQuote > 1) return line.slice(1, endQuote).trim();
    }
    if (line.includes(',')) {
      return line.split(',')[0].replace(/^"|"$/g, '').trim();
    }
    return line.trim();
  });

  // Skip common CSV header rows
  const filtered = extracted.filter((item, idx) => {
    if (idx === 0 && /^(url|link|website|address|domain)$/i.test(item)) return false;
    return item.length > 0;
  });

  // Deduplicate while preserving order
  return Array.from(new Set(filtered)).slice(0, maxItems);
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
