export type RiskVerdict = 'low' | 'suspicious' | 'high';

export type SignalSeverity = 'high' | 'medium' | 'low' | 'positive';

export type SignalCategory =
  | 'Brand Impersonation'
  | 'Obfuscation'
  | 'Host & Domain'
  | 'Transport & Scheme'
  | 'Path & Query'
  | 'Trust Check';

export type AnatomyPartKind =
  | 'scheme'
  | 'userinfo'
  | 'subdomain'
  | 'domain'
  | 'tld'
  | 'port'
  | 'path'
  | 'query'
  | 'fragment';

export interface AnatomySegment {
  id: string;
  kind: AnatomyPartKind;
  label: string;
  value: string;
  risk: 'safe' | 'caution' | 'danger';
  explanation: string;
  attackerTip: string;
}

export interface RiskSignal {
  id: string;
  title: string;
  category: SignalCategory;
  severity: SignalSeverity;
  weight: number; // positive adds risk, negative reduces risk
  description: string;
  recommendation: string;
  evidence?: string;
}

export interface BrandMatch {
  brandName: string;
  officialDomain: string;
  matchType: 'exact_official' | 'subdomain_spoof' | 'typosquat' | 'homograph' | 'path_keyword';
  observedHost: string;
  distance?: number;
  skeleton?: string;
}

export interface ParsedUrlDetails {
  rawInput: string;
  normalizedInput: string;
  wasDefanged: boolean;
  assumedScheme: boolean;
  scheme: string;
  isDangerousScheme: boolean;
  userinfo: string;
  hostname: string;
  unicodeHostname: string;
  isPunycode: boolean;
  isIpAddress: boolean;
  ipKind: 'ipv4' | 'ipv6' | 'decimal' | 'hex' | 'octal' | null;
  subdomain: string;
  subdomainDepth: number;
  registrableDomain: string;
  domainLabel: string;
  tld: string;
  port: string;
  path: string;
  query: string;
  queryParams: Array<{ key: string; value: string }>;
  fragment: string;
  parseError?: string;
}

export interface CategoryScoreBreakdown {
  category: SignalCategory;
  points: number;
  count: number;
}

export interface AnalysisResult {
  id: string;
  rawInput: string;
  normalizedUrl: string;
  defangedUrl: string;
  parsed: ParsedUrlDetails;
  riskScore: number; // 0 to 100
  verdict: RiskVerdict;
  verdictLabel: string;
  summary: string;
  signals: RiskSignal[];
  categoryScores: CategoryScoreBreakdown[];
  anatomy: AnatomySegment[];
  brandMatch: BrandMatch | null;
  entropy: number;
  checklist: string[];
  analyzedAt: string;
}

export interface HistoryEntry {
  id: string;
  rawInput: string;
  registrableDomain: string;
  riskScore: number;
  verdict: RiskVerdict;
  verdictLabel: string;
  topSignalTitle: string;
  topCategories?: SignalCategory[];
  analyzedAt: string;
}

export interface PracticeScenario {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  channel: 'Email' | 'SMS' | 'Slack' | 'Browser Hover';
  sender: string;
  subject?: string;
  message: string;
  url: string;
  expectedVerdict: 'phishing' | 'legitimate';
  techniqueLabel: string;
  hint: string;
  takeaway: string;
}

export interface PracticeProgress {
  answered: Record<string, { chosen: 'phishing' | 'legitimate'; correct: boolean; answeredAt: string }>;
  currentStreak: number;
  bestStreak: number;
}
