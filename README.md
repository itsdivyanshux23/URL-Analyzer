# LinkLens — Phishing URL Security Analyzer

A dark-mode cybersecurity dashboard, heuristic phishing URL analyzer, PDF report generator, and interactive awareness lab built with React, TypeScript, Tailwind CSS, and jsPDF. Every check runs strictly offline in the browser — submitted URLs are never visited or executed.

## Features

- **Security Dashboard**: Dark workstation layout with responsive sidebar navigation, quick URL scanner, 4-column security overview (`Total Scans`, `High Risk`, `Medium Risk`, `Low Risk`), risk distribution breakdown, triggered threat categories, and recent scans table.
- **Advanced URL Analysis Engine**: Detects dangerous schemes (`javascript:`, `data:`), plaintext HTTP, `@` credential spoofing, raw and obfuscated IPs (IPv4, IPv6, decimal, hex, octal), non-standard ports, Punycode (`xn--`), mixed-script Unicode homographs, brand impersonation (subdomain spoofing, leet-speak typosquatting, Damerau-Levenshtein distance), abused TLDs (including `.zip` / `.mov`), URL shorteners, open redirects, executable downloads, entropy anomalies, and defanged IOC notation (`hxxps://`, `[.]`).
- **Results & URL Anatomy Inspector**: Radial 0–100 risk gauge with **Low Risk**, **Medium Risk**, and **High Risk** classifications, category score contribution breakdown, clickable URL anatomy dissection, side-by-side lookalike vs. official domain comparisons, filterable individual security checks with evidence and recommendations.
- **Scan History & PDF / CSV Reporting**: LocalStorage-backed history with live search, risk filtering, single-click deletion, inline clear confirmation, downloadable **PDF forensic reports** (single URL and history summary via `jsPDF`), and formula-injection-safe **CSV** / **JSON** exports.
- **Batch Scan**: Triage up to 200 URLs via paste or `.txt` / `.csv` upload with sorting and filtering.
- **Learning Hub**: Structured education covering *What is Phishing?*, *Common Techniques* (with live links into the Inspector), an interactive 5-step right-to-left domain reader, and *Online Safety Tips*.
- **Practice Lab**: 12 realistic email, SMS, Slack, and browser-hover scenarios with clues, live detector scoring, streak tracking, and persistent progress.

## Architecture

- `src/lib/urlParser.ts` — Safe non-executing URL parser, defanged IOC normalizer, IP classifier, multi-part TLD splitter
- `src/lib/homographs.ts` — Unicode confusable skeleton folding, mixed-script detection, RFC 3492 Punycode decoder
- `src/lib/brandDatabase.ts` — Curated brand list, abused TLDs, URL shorteners, leet folding, Damerau-Levenshtein distance
- `src/lib/analyzer.ts` — Deterministic scoring engine, category breakdowns, anatomy segments, checklist generator
- `src/lib/pdfExport.ts` — Client-side PDF report generator (`jsPDF`)
- `src/lib/batchExport.ts` — CSV/JSON export with formula-injection neutralization
- `src/lib/storage.ts` — `localStorage` persistence for scan history and practice progress
- `src/lib/analyzer.test.ts` — `node:test` unit test suite

## Local Development

```bash
npm install
npm run dev
```

## Testing & Verification

```bash
npx tsx --test src/lib/analyzer.test.ts
npm run lint
npm run build
```

## Safety Note

LinkLens uses deterministic heuristic analysis offline. It never fetches external URLs and never renders scanned inputs as clickable links. Because newly registered or compromised legitimate domains may appear structurally clean, always verify unexpected requests through an independent channel.
