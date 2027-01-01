import { decodePunycodeHostname } from './homographs';
import type { ParsedUrlDetails } from './types';

const MULTI_PART_TLDS = new Set([
  'co.uk',
  'org.uk',
  'gov.uk',
  'ac.uk',
  'me.uk',
  'co.in',
  'net.in',
  'org.in',
  'gov.in',
  'ac.in',
  'com.au',
  'net.au',
  'org.au',
  'edu.au',
  'gov.au',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.br',
  'net.br',
  'org.br',
  'co.nz',
  'com.mx',
  'com.cn',
  'com.sg',
  'co.za',
  'com.hk',
  'co.kr',
  'com.tr',
  'co.id',
  'com.ar',
]);

const DANGEROUS_SCHEMES = new Set(['javascript', 'data', 'vbscript', 'file', 'blob']);

export function detectDefanged(raw: string): { text: string; wasDefanged: boolean } {
  let text = raw.trim();
  let wasDefanged = false;

  if (/^hxxps?:\/\//i.test(text)) {
    text = text.replace(/^hxxp/i, 'http');
    wasDefanged = true;
  }
  if (/\[\.\]|\(\.\)|\{.\}/.test(text)) {
    text = text.replace(/\[\.\]|\(\.\)|\{\.\}/g, '.');
    wasDefanged = true;
  }
  if (/\[:\]/.test(text)) {
    text = text.replace(/\[:\]/g, ':');
    wasDefanged = true;
  }
  if (/\[@\]/.test(text)) {
    text = text.replace(/\[@\]/g, '@');
    wasDefanged = true;
  }
  if (/\[\/\]/.test(text)) {
    text = text.replace(/\[\/\]/g, '/');
    wasDefanged = true;
  }

  return { text, wasDefanged };
}

export function defangUrl(url: string): string {
  return url
    .replace(/https:\/\//gi, 'hxxps://')
    .replace(/http:\/\//gi, 'hxxp://')
    .replace(/\./g, '[.]')
    .replace(/@/g, '[@]');
}

export function detectIpHost(host: string): { isIp: boolean; kind: ParsedUrlDetails['ipKind'] } {
  const cleaned = host.replace(/^\[|\]$/g, '');
  if (!cleaned) return { isIp: false, kind: null };

  // Octal IP (e.g., 0177.0.0.1 or 127.0.0.01) — check before IPv4 so leading zeros are flagged
  if (/^[0-7]+(\.[0-7]+){3}$/.test(cleaned) && cleaned.split('.').some((o) => /^0\d+/.test(o))) {
    return { isIp: true, kind: 'octal' };
  }

  // Standard IPv4
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(cleaned)) {
    const octets = cleaned.split('.').map(Number);
    if (octets.every((o) => o >= 0 && o <= 255)) {
      return { isIp: true, kind: 'ipv4' };
    }
  }

  // IPv6
  if (cleaned.includes(':') && /^[0-9a-fA-F:]+$/.test(cleaned)) {
    return { isIp: true, kind: 'ipv6' };
  }

  // Decimal integer IP (e.g., 3232235777 or 2130706433)
  if (/^\d{7,10}$/.test(cleaned)) {
    const num = Number(cleaned);
    if (num >= 0 && num <= 0xffffffff) {
      return { isIp: true, kind: 'decimal' };
    }
  }

  // Hex IP (e.g., 0x7f.0.0.1 or 0x7f000001)
  if (/^0x[0-9a-fA-F]+(\.[0-9a-fA-FxX]+){0,3}$/.test(cleaned)) {
    return { isIp: true, kind: 'hex' };
  }

  return { isIp: false, kind: null };
}

export function splitDomainParts(hostname: string, isIp: boolean): {
  subdomain: string;
  subdomainDepth: number;
  registrableDomain: string;
  domainLabel: string;
  tld: string;
} {
  if (!hostname || isIp) {
    return {
      subdomain: '',
      subdomainDepth: 0,
      registrableDomain: hostname,
      domainLabel: hostname,
      tld: '',
    };
  }

  const trimmed = hostname.replace(/\.+$/, '');
  const labels = trimmed.split('.').filter(Boolean);
  if (labels.length <= 1) {
    return {
      subdomain: '',
      subdomainDepth: 0,
      registrableDomain: trimmed,
      domainLabel: trimmed,
      tld: '',
    };
  }

  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`.toLowerCase();
  const suffixCount = MULTI_PART_TLDS.has(lastTwo) && labels.length >= 3 ? 2 : 1;

  const tld = labels.slice(labels.length - suffixCount).join('.');
  const domainLabel = labels[labels.length - suffixCount - 1] ?? '';
  const registrableDomain = domainLabel ? `${domainLabel}.${tld}` : tld;
  const subLabels = labels.slice(0, Math.max(0, labels.length - suffixCount - 1));

  return {
    subdomain: subLabels.join('.'),
    subdomainDepth: subLabels.length,
    registrableDomain,
    domainLabel,
    tld,
  };
}

export function parseUrlSafely(rawInput: string): ParsedUrlDetails {
  const trimmed = rawInput.trim();
  const base: ParsedUrlDetails = {
    rawInput,
    normalizedInput: trimmed,
    wasDefanged: false,
    assumedScheme: false,
    scheme: '',
    isDangerousScheme: false,
    userinfo: '',
    hostname: '',
    unicodeHostname: '',
    isPunycode: false,
    isIpAddress: false,
    ipKind: null,
    subdomain: '',
    subdomainDepth: 0,
    registrableDomain: '',
    domainLabel: '',
    tld: '',
    port: '',
    path: '',
    query: '',
    queryParams: [],
    fragment: '',
  };

  if (!trimmed) {
    return { ...base, parseError: 'Please enter a URL or link to inspect.' };
  }

  const { text: refanged, wasDefanged } = detectDefanged(trimmed);
  let candidate = refanged;
  let assumedScheme = false;

  // Check explicit dangerous schemes before trying to prepend https://
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(candidate);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (DANGEROUS_SCHEMES.has(scheme)) {
      return {
        ...base,
        normalizedInput: candidate,
        wasDefanged,
        scheme,
        isDangerousScheme: true,
        path: candidate.slice(scheme.length + 1),
      };
    }
    // Check non-hierarchical scheme like mailto:
    if (scheme === 'mailto' || scheme === 'tel' || scheme === 'sms') {
      return {
        ...base,
        normalizedInput: candidate,
        wasDefanged,
        scheme,
        isDangerousScheme: false,
        path: candidate.slice(scheme.length + 1),
        parseError: `This is a "${scheme}:" contact link rather than a web address.`,
      };
    }
    // If scheme is NOT followed by //, treat e.g. "localhost:3000" or "site.com:8080" as host:port
    if (!candidate.slice(scheme.length).startsWith('://') && scheme !== 'http' && scheme !== 'https' && scheme !== 'ftp') {
      candidate = `https://${candidate}`;
      assumedScheme = true;
    }
  } else {
    candidate = `https://${candidate}`;
    assumedScheme = true;
  }

  // Extract raw userinfo safely before URL constructor normalizes away odd '@' patterns
  let rawUserinfo = '';
  const afterScheme = candidate.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const authorityPart = afterScheme.split(/[/?#]/)[0] ?? '';
  if (authorityPart.includes('@')) {
    const lastAt = authorityPart.lastIndexOf('@');
    rawUserinfo = authorityPart.slice(0, lastAt);
  }

  try {
    const urlObj = new URL(candidate);
    const scheme = urlObj.protocol.replace(/:$/, '').toLowerCase();
    const rawHostFromAuthority = authorityPart.includes('@')
      ? authorityPart.slice(authorityPart.lastIndexOf('@') + 1).replace(/:\d+$/, '')
      : authorityPart.replace(/:\d+$/, '');

    // Preserve non-ASCII characters if browser URL constructor converted them to punycode
    const hostname = urlObj.hostname.toLowerCase();
    const isPunycode = hostname.includes('xn--');
    const unicodeHostname = isPunycode
      ? decodePunycodeHostname(hostname)
      : /[^\x00-\x7f]/.test(rawHostFromAuthority)
      ? rawHostFromAuthority.toLowerCase()
      : hostname;

    const ipCheck = detectIpHost(rawHostFromAuthority || hostname);
    const effectiveHost = ipCheck.isIp && ipCheck.kind !== 'ipv4' && ipCheck.kind !== 'ipv6'
      ? rawHostFromAuthority.toLowerCase()
      : hostname;

    // Validate host looks plausibly like a hostname or IP
    if (!effectiveHost || (effectiveHost.indexOf('.') === -1 && !ipCheck.isIp && effectiveHost !== 'localhost')) {
      return {
        ...base,
        normalizedInput: candidate,
        wasDefanged,
        assumedScheme,
        scheme,
        hostname: effectiveHost,
        parseError: 'Enter a valid web address including a domain suffix (for example, example.com).',
      };
    }

    const parts = splitDomainParts(unicodeHostname || effectiveHost, ipCheck.isIp);
    const queryParams: Array<{ key: string; value: string }> = [];
    urlObj.searchParams.forEach((value, key) => {
      queryParams.push({ key, value });
    });

    const userinfo = rawUserinfo || (urlObj.username ? `${urlObj.username}${urlObj.password ? `:${urlObj.password}` : ''}` : '');

    return {
      rawInput,
      normalizedInput: candidate,
      wasDefanged,
      assumedScheme,
      scheme,
      isDangerousScheme: DANGEROUS_SCHEMES.has(scheme),
      userinfo,
      hostname: effectiveHost,
      unicodeHostname,
      isPunycode,
      isIpAddress: ipCheck.isIp,
      ipKind: ipCheck.kind,
      subdomain: parts.subdomain,
      subdomainDepth: parts.subdomainDepth,
      registrableDomain: parts.registrableDomain,
      domainLabel: parts.domainLabel,
      tld: parts.tld,
      port: urlObj.port,
      path: urlObj.pathname === '/' && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/?#]+\//.test(candidate) ? '' : urlObj.pathname,
      query: urlObj.search,
      queryParams,
      fragment: urlObj.hash,
    };
  } catch {
    return {
      ...base,
      normalizedInput: candidate,
      wasDefanged,
      assumedScheme,
      parseError: 'Could not parse this URL. Check for spaces or malformed characters.',
    };
  }
}
