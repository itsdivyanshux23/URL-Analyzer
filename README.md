# LinkLens — Phishing URL Awareness Detector

A client-side phishing URL inspector, batch scanner, and interactive awareness lab built with React, TypeScript, and Tailwind CSS. Every check runs locally in the browser — submitted URLs are never visited or executed.

## Features

- **URL Inspector & Risk Engine**: Detects dangerous schemes (`javascript:`, `data:`), plaintext HTTP, `@` credential spoofing, raw and obfuscated IPs (IPv4, IPv6, decimal, hex, octal), non-standard ports, Punycode (`xn--`), mixed-script Unicode homographs, brand impersonation (subdomain spoofing, leet-speak typosquatting, Damerau-Levenshtein distance), abused TLDs (including `.zip` / `.mov`), URL shorteners, open redirects, executable downloads, entropy anomalies, and defanged IOC notation (`hxxps://`, `[.]`).
- **Interactive URL Anatomy Breakdown**: Click any segment (scheme, credentials, subdomain, registrable domain, TLD, port, path, query, fragment) to see plain-English explanations and attacker tips, plus side-by-side lookalike vs. official brand comparisons.
- **Batch Scan & Safe Export**: Triage up to 200 URLs via paste or `.txt` / `.csv` import, filter/sort results, and export CSV (with formula-injection neutralization) or JSON reports.
- **Practice Lab**: 12 realistic phishing vs. legitimate scenarios across Email, SMS, Slack, and Browser Hover contexts with clues, live engine explanations, streak tracking, and `localStorage` persistence.
- **Local Scan History**: Searchable, filterable history stored in `localStorage` with one-click re-inspection and CSV export.

## Local Development

```bash
npm install
npm run dev
```

## Tests & Type Checking

```bash
npx tsx --test src/lib/analyzer.test.ts
npm run lint
npm run build
```

## Safety Note

LinkLens uses deterministic heuristic analysis offline. It never fetches external URLs and never renders scanned inputs as clickable links. Because newly registered or compromised legitimate domains may appear structurally clean, always verify unexpected requests through an independent channel.
