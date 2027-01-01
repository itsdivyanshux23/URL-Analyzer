import {
  KNOWN_BRANDS,
  SUSPICIOUS_TLDS,
  URL_SHORTENERS,
  damerauLevenshtein,
  normalizeLookalike,
  normalizeLookalikeAltI,
} from './brandDatabase';
import { analyzeHomographs } from './homographs';
import type {
  AnalysisResult,
  AnatomySegment,
  BrandMatch,
  CategoryScoreBreakdown,
  ParsedUrlDetails,
  RiskSignal,
  RiskVerdict,
  SignalCategory,
} from './types';
import { defangUrl, parseUrlSafely } from './urlParser';

const PHISHING_KEYWORDS = [
  'login',
  'signin',
  'sign-in',
  'verify',
  'verification',
  'secure',
  'security',
  'account',
  'update',
  'billing',
  'suspend',
  'suspended',
  'unlock',
  'confirm',
  'password',
  'passcode',
  'wallet',
  'recovery',
  'recover',
  'claim',
  'prize',
  'urgent',
  'webscr',
  'kyc',
  'otp',
  '2fa',
  'mfa',
  'invoice',
  'payroll',
  'bonus',
  'refund',
  'validate',
  're-activate',
  'reactivate',
  'auth',
  'credential',
];

const REDIRECT_PARAM_NAMES = new Set([
  'redirect',
  'redirect_uri',
  'redirect_url',
  'url',
  'next',
  'return',
  'returnto',
  'return_to',
  'goto',
  'dest',
  'destination',
  'continue',
  'forward',
  'target',
  'redir',
  'callback',
  'out',
]);

const RISKY_FILE_EXTENSIONS = /\.(exe|apk|scr|bat|cmd|vbs|msi|hta|ps1|jar|iso|dmg|img|dll|reg|pif|lnk)(\?|#|$)/i;
const ARCHIVE_FILE_EXTENSIONS = /\.(zip|rar|7z|tar\.gz)(\?|#|$)/i;

export function calculateShannonEntropy(text: string): number {
  if (!text) return 0;
  const counts = new Map<string, number>();
  for (const ch of text) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  const len = text.length;
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return Math.round(entropy * 100) / 100;
}

function makeHashId(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return `scan_${Math.abs(hash).toString(36)}_${Date.now().toString(36)}`;
}

function detectBrandImpersonation(parsed: ParsedUrlDetails, skeletonHost: string): BrandMatch | null {
  if (parsed.isIpAddress || !parsed.registrableDomain) return null;

  const regLower = parsed.registrableDomain.toLowerCase();
  const regParts = regLower.split('.');
  const domainLabel = parsed.domainLabel.toLowerCase();
  const subLower = parsed.subdomain.toLowerCase();
  const pathLower = `${parsed.path} ${parsed.query}`.toLowerCase();

  // 1. Check exact official domain match first
  for (const brand of KNOWN_BRANDS) {
    for (const official of brand.officialDomains) {
      if (regLower === official.toLowerCase()) {
        return {
          brandName: brand.name,
          officialDomain: official,
          matchType: 'exact_official',
          observedHost: parsed.unicodeHostname || parsed.hostname,
        };
      }
      // Special case for official multi-label domains like aws.amazon.com
      if (parsed.hostname.toLowerCase() === official.toLowerCase() || parsed.hostname.toLowerCase().endsWith(`.${official.toLowerCase()}`)) {
        return {
          brandName: brand.name,
          officialDomain: official,
          matchType: 'exact_official',
          observedHost: parsed.unicodeHostname || parsed.hostname,
        };
      }
    }
  }

  // 2. Check homograph match against official domains using confusable skeleton
  const skeletonParts = skeletonHost.split('.');
  const skeletonReg =
    skeletonParts.length >= 2
      ? skeletonParts.slice(skeletonParts.length - (parsed.tld.split('.').length + 1)).join('.')
      : skeletonHost;
  const skeletonLabel = skeletonParts[skeletonParts.length - (parsed.tld.split('.').length + 1)] ?? '';

  if (skeletonHost !== parsed.hostname.toLowerCase()) {
    for (const brand of KNOWN_BRANDS) {
      for (const official of brand.officialDomains) {
        const officialLabel = official.split('.')[0];
        if (skeletonReg === official || skeletonLabel === officialLabel) {
          return {
            brandName: brand.name,
            officialDomain: official,
            matchType: 'homograph',
            observedHost: parsed.unicodeHostname || parsed.hostname,
            skeleton: skeletonHost,
          };
        }
      }
    }
  }

  // 3. Check subdomain spoofing (brand token or official domain inside subdomain)
  if (subLower) {
    const foldedSub = normalizeLookalike(subLower);
    const foldedSubI = normalizeLookalikeAltI(subLower);
    for (const brand of KNOWN_BRANDS) {
      const officialPrimary = brand.officialDomains[0];
      const matchesBrandDomain = brand.officialDomains.some((d) => subLower.includes(d.toLowerCase()));
      const tokenMatches =
        brand.token.length >= 4 &&
        (foldedSub.includes(brand.token) || foldedSubI.includes(brand.token));
      const shortExactLabel =
        brand.token.length < 4 &&
        subLower.split('.').some((lbl) => lbl === brand.token || lbl.split('-').includes(brand.token));

      if (matchesBrandDomain || tokenMatches || shortExactLabel) {
        return {
          brandName: brand.name,
          officialDomain: officialPrimary,
          matchType: 'subdomain_spoof',
          observedHost: parsed.unicodeHostname || parsed.hostname,
        };
      }
    }
  }

  // 4. Check typosquatting / combo-squatting / leet-folding in registrable domain label
  const normalizedLabel = normalizeLookalike(domainLabel);
  const normalizedLabelI = normalizeLookalikeAltI(domainLabel);
  const labelWithoutHyphens = normalizedLabel.replace(/-/g, '');
  const labelWithoutHyphensI = normalizedLabelI.replace(/-/g, '');

  for (const brand of KNOWN_BRANDS) {
    const primaryOfficial = brand.officialDomains[0];
    const target = brand.officialDomains[0].split('.')[0].toLowerCase();
    const token = brand.token.toLowerCase();

    // Combo-squatting: e.g. paypal-login-secure.com, secureamazon.net
    if (
      token.length >= 4 &&
      (normalizedLabel.includes(token) ||
        normalizedLabelI.includes(token) ||
        labelWithoutHyphens.includes(token) ||
        labelWithoutHyphensI.includes(token))
    ) {
      const dist = damerauLevenshtein(domainLabel, target);
      return {
        brandName: brand.name,
        officialDomain: primaryOfficial,
        matchType: 'typosquat',
        observedHost: parsed.unicodeHostname || parsed.hostname,
        distance: dist,
      };
    }

    // Direct Damerau-Levenshtein typo check on registrable domain label
    const compareTarget = target.length >= 5 ? target : token.length >= 5 ? token : '';
    if (compareTarget) {
      const maxDist = compareTarget.length >= 8 ? 2 : 1;
      const distRaw = damerauLevenshtein(domainLabel, compareTarget);
      const distFolded = damerauLevenshtein(normalizedLabel, compareTarget);
      const distFoldedI = damerauLevenshtein(normalizedLabelI, compareTarget);
      const minDist = Math.min(distRaw, distFolded, distFoldedI);

      if (minDist >= 0 && minDist <= maxDist && regLower !== primaryOfficial && !brand.officialDomains.includes(regLower)) {
        // Guard against common unrelated short dictionary words (e.g., "apple" vs "apply")
        if (compareTarget === 'apple' && domainLabel === 'apply') continue;
        if (compareTarget === 'steam' && domainLabel === 'stream') continue;
        if (compareTarget === 'chase' && (domainLabel === 'phase' || domainLabel === 'chose')) continue;
        if (compareTarget === 'slack' && (domainLabel === 'black' || domainLabel === 'stack')) continue;
        if (compareTarget === 'stripe' && (domainLabel === 'strike' || domainLabel === 'strict')) continue;
        if (regParts[0] === domainLabel) {
          return {
            brandName: brand.name,
            officialDomain: primaryOfficial,
            matchType: 'typosquat',
            observedHost: parsed.unicodeHostname || parsed.hostname,
            distance: minDist,
          };
        }
      }
    }
  }

  // 5. Check brand names mentioned inside path/query on an unrelated domain
  for (const brand of KNOWN_BRANDS) {
    if (brand.token.length < 5) continue;
    const regex = new RegExp(`(^|[/\\-_?&=])${brand.token}([/\\-_?&=.]|$)`, 'i');
    if (regex.test(pathLower)) {
      return {
        brandName: brand.name,
        officialDomain: brand.officialDomains[0],
        matchType: 'path_keyword',
        observedHost: parsed.unicodeHostname || parsed.hostname,
      };
    }
  }

  return null;
}

function buildAnatomySegments(
  parsed: ParsedUrlDetails,
  signals: RiskSignal[],
  brandMatch: BrandMatch | null
): AnatomySegment[] {
  const segments: AnatomySegment[] = [];
  const hasId = (id: string) => signals.some((s) => s.id === id);

  if (parsed.scheme) {
    const schemeRisk = parsed.isDangerousScheme
      ? 'danger'
      : parsed.scheme !== 'https'
      ? 'caution'
      : 'safe';
    segments.push({
      id: 'seg_scheme',
      kind: 'scheme',
      label: 'Scheme',
      value: `${parsed.scheme}://`,
      risk: schemeRisk,
      explanation: parsed.isDangerousScheme
        ? `Uses "${parsed.scheme}:" which can execute code or load embedded content directly instead of opening a normal website.`
        : parsed.assumedScheme
        ? 'No protocol was included, so we assumed HTTPS for analysis. Always verify the actual padlock and protocol in your browser.'
        : parsed.scheme === 'https'
        ? 'Uses HTTPS encryption to protect data in transit — though phishing sites can also obtain HTTPS certificates.'
        : 'Uses unencrypted HTTP. Anything typed on this page can be intercepted or altered on the network.',
      attackerTip: 'Remember: HTTPS only means the connection is encrypted, not that the site owner is trustworthy.',
    });
  }

  if (parsed.userinfo) {
    segments.push({
      id: 'seg_userinfo',
      kind: 'userinfo',
      label: 'Credentials (@)',
      value: `${parsed.userinfo}@`,
      risk: 'danger',
      explanation: `Everything before the "@" symbol is treated as username/password text and ignored for routing. Your browser actually connects to "${parsed.hostname}".`,
      attackerTip: 'Attackers write "https://trusted-bank.com@evil.site" hoping you stop reading before the "@".',
    });
  }

  if (parsed.subdomain) {
    const subRisk =
      brandMatch?.matchType === 'subdomain_spoof'
        ? 'danger'
        : hasId('excessive_subdomains')
        ? 'caution'
        : 'safe';
    segments.push({
      id: 'seg_subdomain',
      kind: 'subdomain',
      label: 'Subdomain',
      value: `${parsed.subdomain}.`,
      risk: subRisk,
      explanation:
        brandMatch?.matchType === 'subdomain_spoof'
          ? `Contains "${brandMatch.brandName}" inside the subdomain, NOT the real domain. The actual site owner is "${parsed.registrableDomain}".`
          : hasId('excessive_subdomains')
          ? `Deeply nested subdomain (${parsed.subdomainDepth} levels). Attackers pile on extra labels to push the real domain off narrow screens.`
          : `Subdomain owned and controlled by "${parsed.registrableDomain}".`,
      attackerTip: 'Always read the domain right-to-left: the last two labels before the first single "/" show who actually owns the site.',
    });
  }

  if (parsed.domainLabel) {
    const domainRisk =
      brandMatch?.matchType === 'homograph' ||
      brandMatch?.matchType === 'typosquat' ||
      parsed.isIpAddress ||
      hasId('punycode_idn')
        ? 'danger'
        : hasId('high_entropy_host') || hasId('long_hostname') || hasId('hyphenated_domain')
        ? 'caution'
        : 'safe';
    segments.push({
      id: 'seg_domain',
      kind: 'domain',
      label: parsed.isIpAddress ? 'IP Host' : 'Registrable Domain',
      value: parsed.isIpAddress ? parsed.hostname : parsed.tld ? `${parsed.domainLabel}.` : parsed.domainLabel,
      risk: domainRisk,
      explanation: parsed.isIpAddress
        ? `Raw IP address (${parsed.ipKind?.toUpperCase()}) used instead of a registered domain name. Legitimate consumer portals rarely ask users to log in via raw IPs.`
        : brandMatch?.matchType === 'homograph'
        ? `Visual lookalike attack: contains non-ASCII characters disguised to mimic "${brandMatch.officialDomain}".`
        : brandMatch?.matchType === 'typosquat'
        ? `Closely resembles "${brandMatch.officialDomain}", suggesting a lookalike or misspelled domain.`
        : brandMatch?.matchType === 'exact_official'
        ? `Matches the known official domain for ${brandMatch.brandName} (${brandMatch.officialDomain}).`
        : `This is the true registered owner of the link: "${parsed.registrableDomain}".`,
      attackerTip: 'This is the single most important part of a URL to verify before signing in or paying.',
    });
  }

  if (parsed.tld) {
    const tldRisk = hasId('suspicious_tld') ? 'caution' : 'safe';
    segments.push({
      id: 'seg_tld',
      kind: 'tld',
      label: 'TLD Suffix',
      value: parsed.tld,
      risk: tldRisk,
      explanation: hasId('suspicious_tld')
        ? `The ".${parsed.tld}" top-level domain is inexpensive or frequently abused in disposable phishing campaigns.`
        : `Standard top-level domain suffix (".${parsed.tld}").`,
      attackerTip: 'Watch out for ".zip" and ".mov" domains — they look like file names in messages and emails.',
    });
  }

  if (parsed.port) {
    segments.push({
      id: 'seg_port',
      kind: 'port',
      label: 'Port',
      value: `:${parsed.port}`,
      risk: hasId('nonstandard_port') ? 'caution' : 'safe',
      explanation: hasId('nonstandard_port')
        ? `Uses non-standard port ${parsed.port}. Everyday websites use port 443 (HTTPS) or 80 (HTTP).`
        : `Standard web port (${parsed.port}).`,
      attackerTip: 'Unexpected port numbers often indicate a temporary server or compromised home/test machine.',
    });
  }

  if (parsed.path) {
    const pathRisk =
      hasId('risky_download') || hasId('double_slash_redirect')
        ? 'danger'
        : hasId('phishing_keywords') || hasId('brand_in_path') || hasId('archive_download')
        ? 'caution'
        : 'safe';
    segments.push({
      id: 'seg_path',
      kind: 'path',
      label: 'Path',
      value: parsed.path,
      risk: pathRisk,
      explanation: hasId('risky_download')
        ? 'Points to an executable or installer file. Downloading unexpected executables is a primary malware delivery route.'
        : hasId('double_slash_redirect')
        ? 'Contains "//" inside the path, which can disguise a redirect or confuse quick visual inspection.'
        : hasId('phishing_keywords')
        ? 'Contains sensitive action words (like login, verify, or update) that attackers use to create urgency.'
        : 'Directory or page path on the destination server.',
      attackerTip: 'Attackers can put any folder name they want here, including "/paypal/secure/login".',
    });
  }

  if (parsed.query) {
    const queryRisk =
      hasId('open_redirect_param')
        ? 'danger'
        : hasId('encoded_obfuscation') || hasId('long_token_param')
        ? 'caution'
        : 'safe';
    segments.push({
      id: 'seg_query',
      kind: 'query',
      label: 'Query Parameters',
      value: parsed.query,
      risk: queryRisk,
      explanation: hasId('open_redirect_param')
        ? 'Includes a redirect parameter pointing to another external address. Clicking may bounce you off the first site to a malicious one.'
        : hasId('encoded_obfuscation')
        ? 'Contains heavy percent-encoding (%XX) that can obscure the real text or embedded link.'
        : hasId('long_token_param')
        ? 'Contains a very long encoded token, which phishing kits sometimes use to pre-fill your email or evade scanners.'
        : 'Key-value parameters passed to the web page.',
      attackerTip: 'Inspect values after "redirect=", "url=", or "next=" — they often reveal a hidden second destination.',
    });
  }

  if (parsed.fragment) {
    segments.push({
      id: 'seg_fragment',
      kind: 'fragment',
      label: 'Fragment',
      value: parsed.fragment,
      risk: parsed.fragment.length > 48 ? 'caution' : 'safe',
      explanation:
        parsed.fragment.length > 48
          ? 'Unusually long fragment (#...) after the URL. Some phishing pages hide target emails or Base64 data in fragments.'
          : 'Client-side anchor pointing to a section of the page.',
      attackerTip: 'Data after "#" is never sent to the server, making it a common hiding spot for email-prefill phishing scripts.',
    });
  }

  return segments;
}

function buildChecklist(verdict: RiskVerdict, signals: RiskSignal[], brandMatch: BrandMatch | null): string[] {
  const tips: string[] = [];

  if (verdict === 'high') {
    tips.push('Do not click this link, enter your password, or download any files from it.');
  } else if (verdict === 'suspicious') {
    tips.push('Pause before clicking and confirm the request through an independent channel (official app or phone number).');
  } else {
    tips.push('No major structural red flags appeared, but still verify the sender and page content before entering sensitive data.');
  }

  if (brandMatch && brandMatch.matchType !== 'exact_official') {
    tips.push(`Open a new browser tab and type "${brandMatch.officialDomain}" manually instead of using this link.`);
  }

  if (signals.some((s) => s.id === 'shortened_url')) {
    tips.push('Use a link-expander or check the source before opening shortened URLs from unexpected messages.');
  }

  if (signals.some((s) => s.id === 'risky_download' || s.id === 'archive_download')) {
    tips.push('Never open unexpected executables, scripts, or ZIP archives from emails or direct messages.');
  }

  if (signals.some((s) => s.id === 'plaintext_http')) {
    tips.push('Avoid entering logins, card numbers, or personal details on unencrypted http:// pages.');
  }

  if (signals.some((s) => s.id === 'userinfo_at_trick')) {
    tips.push('Ignore everything before the "@" symbol — browsers only navigate to the host listed after it.');
  }

  tips.push('When in doubt, report suspicious links to your IT or security team using the defanged copy.');

  return tips.slice(0, 5);
}

function computeCategoryScores(signals: RiskSignal[]): CategoryScoreBreakdown[] {
  const map = new Map<SignalCategory, { points: number; count: number }>();
  for (const s of signals) {
    if (s.weight === 0) continue;
    const prev = map.get(s.category) ?? { points: 0, count: 0 };
    map.set(s.category, { points: prev.points + s.weight, count: prev.count + 1 });
  }
  return Array.from(map.entries())
    .map(([category, data]) => ({ category, points: data.points, count: data.count }))
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
}

export function analyzeUrl(rawInput: string): AnalysisResult {
  const parsed = parseUrlSafely(rawInput);
  const signals: RiskSignal[] = [];

  if (parsed.parseError && !parsed.isDangerousScheme) {
    return {
      id: makeHashId(rawInput),
      rawInput,
      normalizedUrl: parsed.normalizedInput,
      defangedUrl: defangUrl(parsed.normalizedInput),
      parsed,
      riskScore: 0,
      verdict: 'low',
      verdictLabel: 'Invalid Input',
      summary: parsed.parseError,
      signals: [],
      categoryScores: [],
      anatomy: [],
      brandMatch: null,
      entropy: 0,
      checklist: [],
      analyzedAt: new Date().toISOString(),
    };
  }

  // Handle dangerous executable schemes immediately
  if (parsed.isDangerousScheme) {
    signals.push({
      id: 'dangerous_scheme',
      title: `Dangerous "${parsed.scheme}:" URI scheme`,
      category: 'Transport & Scheme',
      severity: 'high',
      weight: 85,
      description: `This link uses the "${parsed.scheme}:" scheme instead of HTTP/HTTPS. Opening it can execute script code, access local files, or display spoofed content with no domain identity.`,
      recommendation: 'Discard this link immediately. Legitimate notifications always link to standard https:// web pages.',
      evidence: `${parsed.scheme}:${parsed.path.slice(0, 60)}`,
    });

    const anatomy = buildAnatomySegments(parsed, signals, null);
    return {
      id: makeHashId(rawInput),
      rawInput,
      normalizedUrl: parsed.normalizedInput,
      defangedUrl: defangUrl(parsed.normalizedInput),
      parsed,
      riskScore: 95,
      verdict: 'high',
      verdictLabel: 'High Risk',
      summary: `Critical scheme warning: "${parsed.scheme}:" links can run code or hide arbitrary content directly inside your browser.`,
      signals,
      categoryScores: computeCategoryScores(signals),
      anatomy,
      brandMatch: null,
      entropy: 0,
      checklist: buildChecklist('high', signals, null),
      analyzedAt: new Date().toISOString(),
    };
  }

  const hostForAnalysis = parsed.unicodeHostname || parsed.hostname;
  const homographInfo = analyzeHomographs(hostForAnalysis);
  const entropy = calculateShannonEntropy(parsed.domainLabel.replace(/-/g, ''));
  const brandMatch = detectBrandImpersonation(parsed, homographInfo.skeleton);

  // 1. Defanged IOC notice (informational, zero penalty — analyst practice)
  if (parsed.wasDefanged) {
    signals.push({
      id: 'defanged_ioc',
      title: 'Defanged indicator normalized safely',
      category: 'Obfuscation',
      severity: 'low',
      weight: 0,
      description: 'Input used defanged notation (such as hxxp or [.]) commonly shared by security analysts so links cannot be clicked accidentally. It was safely parsed without visiting the site.',
      recommendation: 'Keep links defanged when emailing or chatting about suspected phishing.',
      evidence: rawInput.trim(),
    });
  }

  // 2. Transport / Scheme check
  if (parsed.scheme === 'http') {
    signals.push({
      id: 'plaintext_http',
      title: 'Unencrypted HTTP connection',
      category: 'Transport & Scheme',
      severity: 'medium',
      weight: 16,
      description: 'Uses plaintext HTTP without TLS encryption. Attackers on the same Wi-Fi or network path can inspect or modify traffic.',
      recommendation: 'Do not enter credentials or payment info on HTTP pages.',
      evidence: 'http://',
    });
  } else if (parsed.scheme === 'ftp') {
    signals.push({
      id: 'ftp_scheme',
      title: 'Unencrypted FTP transfer link',
      category: 'Transport & Scheme',
      severity: 'medium',
      weight: 22,
      description: 'Points to a legacy FTP server rather than a standard website.',
      recommendation: 'Verify the sender before downloading anything over FTP.',
      evidence: 'ftp://',
    });
  } else if (parsed.scheme === 'https' && !parsed.assumedScheme) {
    signals.push({
      id: 'https_present',
      title: 'Encrypted HTTPS scheme',
      category: 'Trust Check',
      severity: 'positive',
      weight: -4,
      description: 'Connection uses HTTPS encryption. Note: many phishing sites also use HTTPS, so check the domain too.',
      recommendation: 'Confirm the registrable domain matches who you expect.',
      evidence: 'https://',
    });
  }

  // 3. Userinfo "@" authority spoofing
  if (parsed.userinfo) {
    signals.push({
      id: 'userinfo_at_trick',
      title: 'Deceptive "@" credential prefix in URL',
      category: 'Obfuscation',
      severity: 'high',
      weight: 42,
      description: `The "@" symbol hides the real destination. Text before "@" ("${parsed.userinfo}") is ignored as login info while your browser actually goes to "${parsed.hostname}".`,
      recommendation: 'Treat any web link containing "@" in the domain area as a phishing attempt.',
      evidence: `${parsed.userinfo}@${parsed.hostname}`,
    });
  }

  // 4. Raw IP host (IPv4, IPv6, decimal, hex, octal)
  if (parsed.isIpAddress) {
    const isObfuscatedIp = parsed.ipKind === 'decimal' || parsed.ipKind === 'hex' || parsed.ipKind === 'octal';
    signals.push({
      id: 'ip_address_host',
      title: isObfuscatedIp
        ? `Obfuscated ${parsed.ipKind?.toUpperCase()} IP address host`
        : 'Raw IP address instead of domain name',
      category: 'Obfuscation',
      severity: 'high',
      weight: isObfuscatedIp ? 48 : 34,
      description: isObfuscatedIp
        ? `Uses an encoded numeric IP format (${parsed.hostname}) designed to bypass basic URL filters and disguise the server location.`
        : `Points directly to IP address "${parsed.hostname}" rather than a registered organization domain.`,
      recommendation: 'Legitimate banks, shops, and cloud apps do not send customers to raw IP addresses to sign in.',
      evidence: parsed.hostname,
    });
  }

  // 5. Non-standard port
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    signals.push({
      id: 'nonstandard_port',
      title: `Non-standard network port (:${parsed.port})`,
      category: 'Host & Domain',
      severity: 'medium',
      weight: 16,
      description: `Specifies unusual port :${parsed.port}. Standard websites listen on port 443 (HTTPS) or 80 (HTTP).`,
      recommendation: 'Confirm why this link specifies a custom port before opening it.',
      evidence: `:${parsed.port}`,
    });
  }

  // 6. Punycode / IDN & Homograph attacks
  if (parsed.isPunycode) {
    signals.push({
      id: 'punycode_idn',
      title: 'Punycode (xn--) internationalized domain',
      category: 'Obfuscation',
      severity: 'high',
      weight: 28,
      description: `Uses Punycode encoding ("${parsed.hostname}") which decodes to "${parsed.unicodeHostname}". Attackers register lookalike foreign characters to impersonate trusted brands.`,
      recommendation: 'Inspect each character closely and type the official domain manually.',
      evidence: `${parsed.hostname} → ${parsed.unicodeHostname}`,
    });
  }

  if (homographInfo.hasMixedScripts) {
    const sampleChars = homographInfo.confusableChars
      .slice(0, 4)
      .map((c) => `"${c.char}" (${c.codePoint} ≈ "${c.looksLike}")`)
      .join(', ');
    signals.push({
      id: 'mixed_script_homograph',
      title: 'Mixed-script Unicode homograph detected',
      category: 'Brand Impersonation',
      severity: 'high',
      weight: 44,
      description: `Combines characters from multiple alphabets (${homographInfo.scriptsDetected.join(' + ')}) in the hostname${sampleChars ? `: ${sampleChars}` : ''}. This is a classic visual spoofing technique.`,
      recommendation: 'Do not trust visual appearance — this domain swaps letters for lookalikes.',
      evidence: `${hostForAnalysis} → skeleton: ${homographInfo.skeleton}`,
    });
  } else if (homographInfo.confusableChars.length > 0 && !parsed.isPunycode) {
    signals.push({
      id: 'non_ascii_confusable',
      title: 'Non-ASCII lookalike characters in hostname',
      category: 'Obfuscation',
      severity: 'medium',
      weight: 24,
      description: `Hostname contains non-ASCII characters that visually resemble standard Latin letters.`,
      recommendation: 'Verify the sender and navigate directly to the official site.',
      evidence: homographInfo.confusableChars
        .slice(0, 3)
        .map((c) => `${c.char} (${c.codePoint})`)
        .join(', '),
    });
  }

  // 7. Brand impersonation findings
  if (brandMatch) {
    if (brandMatch.matchType === 'exact_official') {
      signals.push({
        id: 'official_brand_match',
        title: `Recognized official ${brandMatch.brandName} domain`,
        category: 'Trust Check',
        severity: 'positive',
        weight: -15,
        description: `The registrable domain "${parsed.registrableDomain}" matches the official domain list for ${brandMatch.brandName}.`,
        recommendation: 'Check query parameters and downloads below just in case of an open redirect.',
        evidence: brandMatch.officialDomain,
      });
    } else if (brandMatch.matchType === 'homograph') {
      signals.push({
        id: 'brand_homograph',
        title: `Homograph impersonation of ${brandMatch.brandName}`,
        category: 'Brand Impersonation',
        severity: 'high',
        weight: 45,
        description: `Disguises foreign/lookalike characters to mimic "${brandMatch.officialDomain}".`,
        recommendation: `Visit "${brandMatch.officialDomain}" directly by typing it yourself.`,
        evidence: `${parsed.unicodeHostname} vs ${brandMatch.officialDomain}`,
      });
    } else if (brandMatch.matchType === 'subdomain_spoof') {
      signals.push({
        id: 'brand_subdomain_spoof',
        title: `${brandMatch.brandName} placed in deceptive subdomain`,
        category: 'Brand Impersonation',
        severity: 'high',
        weight: 44,
        description: `Uses "${brandMatch.brandName}" inside the subdomain prefix, while the true owner is "${parsed.registrableDomain}".`,
        recommendation: `Ignore the prefix and go straight to "${brandMatch.officialDomain}".`,
        evidence: `${parsed.subdomain} → owner: ${parsed.registrableDomain}`,
      });
    } else if (brandMatch.matchType === 'typosquat') {
      signals.push({
        id: 'brand_typosquat',
        title: `Possible typosquat / lookalike of ${brandMatch.brandName}`,
        category: 'Brand Impersonation',
        severity: 'high',
        weight: 38,
        description: `The domain "${parsed.registrableDomain}" visually resembles or embeds "${brandMatch.brandName}" without matching its official domain ("${brandMatch.officialDomain}").`,
        recommendation: `Compare letter-by-letter against "${brandMatch.officialDomain}".`,
        evidence: `${parsed.registrableDomain} vs ${brandMatch.officialDomain}`,
      });
    } else if (brandMatch.matchType === 'path_keyword') {
      signals.push({
        id: 'brand_in_path',
        title: `${brandMatch.brandName} referenced on unrelated domain`,
        category: 'Brand Impersonation',
        severity: 'medium',
        weight: 22,
        description: `The page path mentions "${brandMatch.brandName}" even though the site is hosted on "${parsed.registrableDomain}".`,
        recommendation: `Confirm why an unrelated domain hosts a ${brandMatch.brandName} link.`,
        evidence: `${parsed.registrableDomain}${parsed.path.slice(0, 40)}`,
      });
    }
  }

  // 8. Known URL shortener
  if (URL_SHORTENERS.has(parsed.registrableDomain.toLowerCase())) {
    signals.push({
      id: 'shortened_url',
      title: 'URL shortener hides final destination',
      category: 'Obfuscation',
      severity: 'medium',
      weight: 30,
      description: `Uses "${parsed.registrableDomain}", a link shortening service. The actual destination cannot be verified just by reading this address.`,
      recommendation: 'Treat unexpected shortened links with caution until expanded safely.',
      evidence: parsed.registrableDomain,
    });
  }

  // 9. Suspicious / abused TLD
  const tldLast = parsed.tld.split('.').pop()?.toLowerCase() ?? '';
  if (tldLast && SUSPICIOUS_TLDS.has(tldLast) && brandMatch?.matchType !== 'exact_official') {
    const isFileExtensionTld = tldLast === 'zip' || tldLast === 'mov';
    signals.push({
      id: 'suspicious_tld',
      title: isFileExtensionTld
        ? `File-extension lookalike TLD (.${tldLast})`
        : `Frequently abused domain suffix (.${parsed.tld})`,
      category: 'Host & Domain',
      severity: isFileExtensionTld ? 'high' : 'medium',
      weight: isFileExtensionTld ? 26 : 15,
      description: isFileExtensionTld
        ? `The ".${tldLast}" TLD mimics a common file extension, making links easy to mistake for downloadable files or attachments.`
        : `Top-level domain ".${parsed.tld}" is low-cost and disproportionately seen in disposable phishing campaigns.`,
      recommendation: 'Apply extra scrutiny to unfamiliar sites on this suffix.',
      evidence: `.${parsed.tld}`,
    });
  }

  // 10. Excessive subdomain depth
  if (parsed.subdomainDepth >= 3 && brandMatch?.matchType !== 'exact_official') {
    signals.push({
      id: 'excessive_subdomains',
      title: `Excessive subdomain nesting (${parsed.subdomainDepth} levels)`,
      category: 'Host & Domain',
      severity: parsed.subdomainDepth >= 4 ? 'high' : 'medium',
      weight: parsed.subdomainDepth >= 4 ? 22 : 13,
      description: `Contains ${parsed.subdomainDepth} subdomain levels before "${parsed.registrableDomain}". Deep chains push the true domain out of sight in email clients and mobile browsers.`,
      recommendation: 'Read the last two labels before the first "/" to find the real host.',
      evidence: parsed.subdomain,
    });
  }

  // 11. Excessively long hostname or hyphen stuffing
  if (parsed.hostname.length > 52 && brandMatch?.matchType !== 'exact_official') {
    signals.push({
      id: 'long_hostname',
      title: `Unusually long hostname (${parsed.hostname.length} chars)`,
      category: 'Host & Domain',
      severity: 'medium',
      weight: 12,
      description: 'Long hostnames often aim to bury the real registrable domain past the visible edge of a browser bar.',
      recommendation: 'Scroll or inspect the end of the hostname before trusting it.',
      evidence: `${parsed.hostname.length} characters`,
    });
  }

  const hyphenCount = (parsed.domainLabel.match(/-/g) ?? []).length;
  if (hyphenCount >= 2 && brandMatch?.matchType !== 'exact_official') {
    signals.push({
      id: 'hyphenated_domain',
      title: `Multiple hyphens in domain (${hyphenCount})`,
      category: 'Host & Domain',
      severity: 'low',
      weight: 10,
      description: 'Multi-hyphen domains (like "secure-account-verify-portal.com") are common in quickly registered phishing infrastructure.',
      recommendation: 'Check if this matches the organization’s concise primary domain.',
      evidence: parsed.registrableDomain,
    });
  }

  // 12. High hostname Shannon entropy (random / DGA-like string)
  const labelClean = parsed.domainLabel.replace(/-/g, '');
  const hasMixedAlnum = /[a-z]/i.test(labelClean) && /\d/.test(labelClean);
  const isLikelyRandom =
    !parsed.isIpAddress &&
    labelClean.length >= 9 &&
    brandMatch?.matchType !== 'exact_official' &&
    (entropy >= 3.85 || (entropy >= 3.05 && hasMixedAlnum && !parsed.domainLabel.includes('-')));
  if (isLikelyRandom) {
    signals.push({
      id: 'high_entropy_host',
      title: `Random-looking domain name (entropy ${entropy})`,
      category: 'Host & Domain',
      severity: 'medium',
      weight: 16,
      description: `The domain label "${parsed.domainLabel}" shows high character randomness, typical of auto-generated phishing or malware domains.`,
      recommendation: 'Avoid unfamiliar gibberish domains received in messages.',
      evidence: `Shannon entropy: ${entropy} bits/char`,
    });
  }

  // 13. Phishing action keywords in host/path/query (also split camelCase like ClaimPrize)
  const rawSearchable = `${parsed.subdomain} ${parsed.domainLabel} ${parsed.path} ${parsed.query}`;
  const searchableText = rawSearchable.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  const matchedKeywords = PHISHING_KEYWORDS.filter((kw) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(searchableText);
  });
  const uniqueKeywords = Array.from(new Set(matchedKeywords));
  if (uniqueKeywords.length > 0 && brandMatch?.matchType !== 'exact_official') {
    const weight = Math.min(26, uniqueKeywords.length * 8 + (brandMatch ? 4 : 0));
    signals.push({
      id: 'phishing_keywords',
      title: `Sensitive action keywords (${uniqueKeywords.slice(0, 3).join(', ')})`,
      category: 'Path & Query',
      severity: uniqueKeywords.length >= 3 ? 'high' : 'medium',
      weight,
      description: `Uses ${uniqueKeywords.length} credential or urgency keyword(s) on an unrecognized domain (${parsed.registrableDomain}).`,
      recommendation: 'Urgent prompts to verify, unlock, or update accounts are a primary social-engineering lure.',
      evidence: uniqueKeywords.slice(0, 5).join(', '),
    });
  }

  // 14. Double slash redirect inside path
  if (parsed.path.includes('//')) {
    signals.push({
      id: 'double_slash_redirect',
      title: 'Extra "//" sequence inside URL path',
      category: 'Path & Query',
      severity: 'medium',
      weight: 18,
      description: 'Double slashes after the domain name are frequently used to mimic embedded URLs or redirect users unexpectedly.',
      recommendation: 'Verify what follows the extra "//" before opening.',
      evidence: parsed.path.slice(0, 60),
    });
  }

  // 15. Open redirect query parameters pointing externally
  const openRedirectParams = parsed.queryParams.filter((p) => {
    const k = p.key.toLowerCase();
    const v = p.value.trim();
    if (!REDIRECT_PARAM_NAMES.has(k)) return false;
    return /^(https?:|\/\/|hxxps?:)/i.test(v) || decodeURIComponentSafe(v).match(/^https?:\/\//i);
  });
  if (openRedirectParams.length > 0) {
    const first = openRedirectParams[0];
    signals.push({
      id: 'open_redirect_param',
      title: `External redirect parameter ("${first.key}=")`,
      category: 'Path & Query',
      severity: 'high',
      weight: 26,
      description: `Contains a "${first.key}" query parameter that forwards users to a second URL ("${decodeURIComponentSafe(first.value).slice(0, 60)}"). Attackers abuse open redirects to bounce victims through trusted domains.`,
      recommendation: 'Inspect the redirect target separately before clicking.',
      evidence: `${first.key}=${decodeURIComponentSafe(first.value).slice(0, 60)}`,
    });
  }

  // 16. Heavy percent-encoding obfuscation
  const percentMatches = parsed.normalizedInput.match(/%[0-9a-fA-F]{2}/g) ?? [];
  if (percentMatches.length >= 6) {
    signals.push({
      id: 'encoded_obfuscation',
      title: `Heavy percent-encoding (${percentMatches.length} encoded chars)`,
      category: 'Obfuscation',
      severity: 'medium',
      weight: 14,
      description: 'Excessive %XX encoding obscures readable text and is often used to slip phishing payloads past basic text filters.',
      recommendation: 'Treat heavily encoded links in emails or SMS with suspicion.',
      evidence: `${percentMatches.length} encoded sequences`,
    });
  }

  // 17. Executable or archive download links
  if (RISKY_FILE_EXTENSIONS.test(parsed.path)) {
    signals.push({
      id: 'risky_download',
      title: 'Direct executable / script download link',
      category: 'Path & Query',
      severity: 'high',
      weight: 38,
      description: 'Points straight to an executable, installer, or script file. Opening unexpected downloads can install malware or ransomware.',
      recommendation: 'Only install software from official vendor sites or app stores.',
      evidence: parsed.path.split('/').pop(),
    });
  } else if (ARCHIVE_FILE_EXTENSIONS.test(parsed.path)) {
    signals.push({
      id: 'archive_download',
      title: 'Direct compressed archive download',
      category: 'Path & Query',
      severity: 'medium',
      weight: 18,
      description: 'Links directly to a ZIP/RAR/7z archive file. Attackers frequently hide malicious scripts inside password-protected archives.',
      recommendation: 'Confirm with the sender before extracting unexpected archive links.',
      evidence: parsed.path.split('/').pop(),
    });
  }

  // 18. Suspicious long Base64-like query token
  const longTokenParam = parsed.queryParams.find(
    (p) => p.value.length >= 44 && /^[A-Za-z0-9+/=_-]+$/.test(p.value)
  );
  if (longTokenParam && brandMatch?.matchType !== 'exact_official') {
    signals.push({
      id: 'long_token_param',
      title: `Long opaque query token ("${longTokenParam.key}")`,
      category: 'Path & Query',
      severity: 'low',
      weight: 10,
      description: 'Carries a long encoded string. Phishing campaigns sometimes embed your email address or tracking tokens in URL parameters.',
      recommendation: 'Check if this parameter looks like a tracking ID or pre-filled login identifier.',
      evidence: `${longTokenParam.key}=${longTokenParam.value.slice(0, 28)}…`,
    });
  }

  // 19. Positive structural sanity check when clean
  if (
    !parsed.isIpAddress &&
    !parsed.userinfo &&
    parsed.subdomainDepth <= 2 &&
    parsed.hostname.length <= 32 &&
    !URL_SHORTENERS.has(parsed.registrableDomain.toLowerCase()) &&
    !signals.some((s) => s.severity === 'high' || s.severity === 'medium')
  ) {
    signals.push({
      id: 'clean_structure',
      title: 'Clean, readable domain structure',
      category: 'Trust Check',
      severity: 'positive',
      weight: 0,
      description: 'Short hostname with no IP tricks, hidden credentials, excessive subdomains, or obfuscated encoding detected.',
      recommendation: 'Still verify the sender context before sharing passwords or payments.',
      evidence: parsed.registrableDomain,
    });
  }

  // Compute clamped deterministic score
  let rawScore = signals.reduce((sum, s) => sum + s.weight, 0);
  // If exact official domain with zero high-risk flags, floor gently at 0–15
  if (brandMatch?.matchType === 'exact_official' && !signals.some((s) => s.severity === 'high')) {
    rawScore = Math.max(0, rawScore);
  }
  const riskScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  let verdict: RiskVerdict = 'low';
  let verdictLabel = 'Low Risk';
  if (riskScore >= 55) {
    verdict = 'high';
    verdictLabel = 'High Risk';
  } else if (riskScore >= 25) {
    verdict = 'suspicious';
    verdictLabel = 'Medium Risk';
  }

  const highCount = signals.filter((s) => s.severity === 'high').length;
  const medCount = signals.filter((s) => s.severity === 'medium').length;

  let summary = '';
  if (verdict === 'high') {
    summary = `Strong phishing indicators detected (${highCount} high-risk, ${medCount} medium-risk signals). True host is "${parsed.registrableDomain}".`;
  } else if (verdict === 'suspicious') {
    summary = `Moderate risk detected: found ${medCount + highCount} noteworthy warning sign(s) pointing to "${parsed.registrableDomain}". Verify independently before clicking.`;
  } else if (brandMatch?.matchType === 'exact_official') {
    summary = `Matches the official ${brandMatch.brandName} domain (${brandMatch.officialDomain}) with no critical structural threats found.`;
  } else {
    summary = `No major phishing patterns found in "${parsed.registrableDomain}". Always confirm unexpected requests before signing in.`;
  }

  // Sort signals: high -> medium -> low -> positive, then descending |weight|
  const severityOrder: Record<RiskSignal['severity'], number> = {
    high: 0,
    medium: 1,
    low: 2,
    positive: 3,
  };
  const sortedSignals = [...signals].sort((a, b) => {
    const diff = severityOrder[a.severity] - severityOrder[b.severity];
    if (diff !== 0) return diff;
    return Math.abs(b.weight) - Math.abs(a.weight);
  });

  const anatomy = buildAnatomySegments(parsed, sortedSignals, brandMatch);
  const checklist = buildChecklist(verdict, sortedSignals, brandMatch);

  return {
    id: makeHashId(rawInput),
    rawInput,
    normalizedUrl: parsed.normalizedInput,
    defangedUrl: defangUrl(parsed.normalizedInput),
    parsed,
    riskScore,
    verdict,
    verdictLabel,
    summary,
    signals: sortedSignals,
    categoryScores: computeCategoryScores(sortedSignals),
    anatomy,
    brandMatch,
    entropy,
    checklist,
    analyzedAt: new Date().toISOString(),
  };
}

function decodeURIComponentSafe(str: string): string {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

export const SAMPLE_URLS: Array<{ label: string; url: string; hint: string }> = [
  {
    label: 'Subdomain Spoof',
    url: 'https://paypal.com.account-verify.top/signin?redirect=https://secure-drop.example',
    hint: 'Brand name tucked inside subdomain',
  },
  {
    label: 'Typosquat',
    url: 'https://www.m1cr0s0ft-login.xyz/office365/password-reset',
    hint: 'Leet-speak characters mimic Microsoft',
  },
  {
    label: 'Homograph',
    url: 'https://аpple.com/icloud/verify-billing',
    hint: 'Cyrillic "а" disguised as Latin "a"',
  },
  {
    label: '@ Credential Trick',
    url: 'https://chase.com@198.51.100.42:8443/online-banking',
    hint: 'Browser ignores everything before "@"',
  },
  {
    label: 'Defanged IOC',
    url: 'hxxps://www[.]paypa1[.]com/webscr/confirm-otp',
    hint: 'Analyst-safe notation normalized automatically',
  },
  {
    label: 'Official Brand',
    url: 'https://github.com/login',
    hint: 'Known legitimate HTTPS login route',
  },
];

export const SAMPLE_BATCH_URLS: string[] = [
  'https://paypal.com.account-verify.top/signin',
  'https://github.com/security',
  'https://аpple.com/support/unlock',
  'https://bit.ly/3x9ClaimPrize',
  'http://2130706433/admin/login.php',
  'https://www.amazon.com/gp/css/order-history',
  'https://dhl-express-parcel.zip/invoice_88412.exe',
  'https://docs.google.com/document/d/example',
];
