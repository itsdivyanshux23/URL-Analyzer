import { jsPDF } from 'jspdf';
import type { AnalysisResult, HistoryEntry } from './types';

function safeText(input: string | number | undefined): string {
  // jsPDF built-in Helvetica handles Latin-1; normalize arrows/em-dashes & non-Latin glyphs cleanly
  return String(input ?? '')
    .replace(/\u2192/g, '->')
    .replace(/\u2248/g, '~')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, '|')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

function verdictColorRgb(verdict: AnalysisResult['verdict']): [number, number, number] {
  if (verdict === 'high') return [220, 38, 38];
  if (verdict === 'suspicious') return [217, 119, 6];
  return [22, 163, 74];
}

export function exportAnalysisReportPdf(result: AnalysisResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 84, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('LinkLens Security Assessment Report', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(180, 196, 218);
  doc.text(
    safeText(`Generated: ${new Date(result.analyzedAt).toLocaleString()}  |  Client-side heuristic inspection`),
    margin,
    58
  );

  y = 112;

  // Risk Verdict summary box
  const [r, g, b] = verdictColorRgb(result.verdict);
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 92, 6, 6, 'FD');

  doc.setTextColor(r, g, b);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(safeText(result.verdictLabel.toUpperCase()), margin + 16, y + 26);

  doc.setFontSize(28);
  doc.text(`${result.riskScore}`, pageWidth - margin - 76, y + 36);
  doc.setFontSize(11);
  doc.setTextColor(100, 116, 139);
  doc.text('/ 100', pageWidth - margin - 40, y + 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(safeText(result.summary), contentWidth - 115);
  doc.text(summaryLines, margin + 16, y + 46);

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const defangLines = doc.splitTextToSize(safeText(`Defanged URL: ${result.defangedUrl}`), contentWidth - 32);
  doc.text(defangLines.slice(0, 2), margin + 16, y + 74);

  y += 116;

  // Structural Metadata grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Domain & Transport Summary', margin, y);
  y += 14;

  const metaItems = [
    ['Registrable Host', result.parsed.isDangerousScheme ? `${result.parsed.scheme}: (no host)` : result.parsed.registrableDomain || result.parsed.hostname],
    ['Subdomain Depth', `${result.parsed.subdomainDepth} level(s)`],
    ['Transport / Port', `${result.parsed.scheme.toUpperCase()}${result.parsed.port ? `:${result.parsed.port}` : ''}`],
    ['Domain Entropy', `${result.entropy.toFixed(2)} bits/char`],
    ['Unicode / Punycode', result.parsed.isPunycode ? `Yes (${result.parsed.hostname})` : 'No'],
    ['IP Address Host', result.parsed.isIpAddress ? `Yes (${result.parsed.ipKind?.toUpperCase()})` : 'No'],
  ];

  doc.setDrawColor(226, 232, 240);
  doc.setFontSize(9);
  const colW = contentWidth / 2;
  for (let i = 0; i < metaItems.length; i += 2) {
    ensureSpace(24);
    const left = metaItems[i];
    const right = metaItems[i + 1];
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(safeText(left[0]), margin, y + 12);
    doc.setFont('courier', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(safeText(left[1]).slice(0, 38), margin + 108, y + 12);

    if (right) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 116, 139);
      doc.text(safeText(right[0]), margin + colW, y + 12);
      doc.setFont('courier', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(safeText(right[1]).slice(0, 38), margin + colW + 108, y + 12);
    }
    doc.line(margin, y + 19, pageWidth - margin, y + 19);
    y += 22;
  }

  y += 18;

  // Individual Security Checks
  ensureSpace(40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Individual Security Checks (${result.signals.length})`, margin, y);
  y += 16;

  for (const sig of result.signals) {
    const descLines = doc.splitTextToSize(safeText(sig.description), contentWidth - 20);
    const recLines = doc.splitTextToSize(safeText(`Recommendation: ${sig.recommendation}`), contentWidth - 20);
    const blockH = 26 + descLines.length * 11 + recLines.length * 10 + (sig.evidence ? 12 : 0);
    ensureSpace(blockH + 10);

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y, contentWidth, blockH, 4, 4, 'FD');

    const [sr, sg, sb] =
      sig.severity === 'high'
        ? [220, 38, 38]
        : sig.severity === 'medium'
        ? [180, 83, 9]
        : sig.severity === 'positive'
        ? [22, 163, 74]
        : [71, 85, 105];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(sr, sg, sb);
    const sevLabel = sig.severity === 'positive' ? 'PASSED' : sig.severity.toUpperCase();
    doc.text(safeText(`${sevLabel}  |  ${sig.category}`), margin + 10, y + 13);

    doc.setFont('courier', 'bold');
    const weightText = sig.weight > 0 ? `+${sig.weight} pts` : `${sig.weight} pts`;
    doc.text(weightText, pageWidth - margin - 52, y + 13);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(safeText(sig.title), margin + 10, y + 26);

    let innerY = y + 38;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(descLines, margin + 10, innerY);
    innerY += descLines.length * 11;

    if (sig.evidence) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);
      doc.text(safeText(`Evidence: ${sig.evidence}`).slice(0, 92), margin + 10, innerY);
      innerY += 12;
    }

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(recLines, margin + 10, innerY);

    y += blockH + 8;
  }

  // Recommendations checklist
  y += 10;
  ensureSpace(90);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Recommended User Actions', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  for (const tip of result.checklist) {
    const lines = doc.splitTextToSize(safeText(`- ${tip}`), contentWidth);
    ensureSpace(lines.length * 12 + 4);
    doc.text(lines, margin, y);
    y += lines.length * 12 + 4;
  }

  // Footer disclaimer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'LinkLens performs offline heuristic URL inspection and never visits submitted links. Low risk does not guarantee safety.',
      margin,
      pageHeight - 24
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin - 48, pageHeight - 24);
  }

  const hostSlug = (result.parsed.registrableDomain || result.parsed.scheme || 'url')
    .replace(/[^a-zA-Z0-9.-]/g, '_')
    .slice(0, 32);
  doc.save(`linklens-report-${hostSlug}.pdf`);
}

export function exportHistorySummaryPdf(entries: HistoryEntry[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  let y = 0;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('LinkLens Scan History Summary Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 196, 218);
  const high = entries.filter((e) => e.verdict === 'high').length;
  const med = entries.filter((e) => e.verdict === 'suspicious').length;
  const low = entries.filter((e) => e.verdict === 'low').length;
  doc.text(
    safeText(`Total: ${entries.length}  |  High Risk: ${high}  |  Medium Risk: ${med}  |  Low Risk: ${low}  |  Generated: ${new Date().toLocaleString()}`),
    margin,
    50
  );

  y = 92;

  const drawTableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageWidth - margin * 2, 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('URL', margin + 8, y + 14);
    doc.text('Registrable Host', margin + 290, y + 14);
    doc.text('Risk Level', margin + 440, y + 14);
    doc.text('Score', margin + 520, y + 14);
    doc.text('Primary Finding', margin + 568, y + 14);
    y += 22;
  };

  drawTableHeader();

  doc.setFontSize(8);
  doc.setDrawColor(226, 232, 240);
  for (const row of entries) {
    if (y > pageHeight - 54) {
      doc.addPage();
      y = 40;
      drawTableHeader();
    }
    doc.setFont('courier', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(safeText(row.rawInput).slice(0, 52), margin + 8, y + 14);
    doc.text(safeText(row.registrableDomain).slice(0, 26), margin + 290, y + 14);

    const [vr, vg, vb] = verdictColorRgb(row.verdict);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(vr, vg, vb);
    doc.text(safeText(row.verdictLabel), margin + 440, y + 14);
    doc.setFont('courier', 'bold');
    doc.text(String(row.riskScore), margin + 524, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(safeText(row.topSignalTitle).slice(0, 38), margin + 568, y + 14);

    doc.line(margin, y + 21, pageWidth - margin, y + 21);
    y += 22;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'Generated locally by LinkLens Phishing URL Analyzer. No external URLs were accessed during analysis.',
    margin,
    pageHeight - 20
  );
  doc.save('linklens-history-summary.pdf');
}
