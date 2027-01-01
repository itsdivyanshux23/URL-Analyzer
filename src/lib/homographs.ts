/**
 * Confusable Unicode mapping (Cyrillic, Greek, Latin Extended, Fullwidth)
 * and basic Punycode (RFC 3492) decoder for client-side homograph detection.
 */

export const CONFUSABLE_MAP: Record<string, string> = {
  // Cyrillic lowercase
  '\u0430': 'a', // а
  '\u0435': 'e', // е
  '\u043e': 'o', // о
  '\u0440': 'p', // р
  '\u0441': 'c', // с
  '\u0443': 'y', // у
  '\u0445': 'x', // х
  '\u0455': 's', // ѕ
  '\u0456': 'i', // і
  '\u0458': 'j', // ј
  '\u04bb': 'h', // һ
  '\u0501': 'd', // ԁ
  '\u051b': 'q', // ԛ
  '\u051d': 'w', // ԝ
  '\u043a': 'k', // к
  '\u043c': 'm', // м
  '\u043d': 'h', // н
  '\u0442': 't', // т
  '\u0432': 'b', // в
  // Cyrillic uppercase
  '\u0410': 'a',
  '\u0412': 'b',
  '\u0415': 'e',
  '\u041a': 'k',
  '\u041c': 'm',
  '\u041d': 'h',
  '\u041e': 'o',
  '\u0420': 'p',
  '\u0421': 'c',
  '\u0422': 't',
  '\u0425': 'x',
  // Greek
  '\u03b1': 'a', // α
  '\u03b5': 'e', // ε
  '\u03b9': 'i', // ι
  '\u03ba': 'k', // κ
  '\u03bd': 'v', // ν
  '\u03bf': 'o', // ο
  '\u03c1': 'p', // ρ
  '\u03c4': 't', // τ
  '\u03c5': 'u', // υ
  '\u03c7': 'x', // χ
  '\u0391': 'a',
  '\u0392': 'b',
  '\u0395': 'e',
  '\u0396': 'z',
  '\u0397': 'h',
  '\u0399': 'i',
  '\u039a': 'k',
  '\u039c': 'm',
  '\u039d': 'n',
  '\u039f': 'o',
  '\u03a1': 'p',
  '\u03a4': 't',
  '\u03a5': 'y',
  '\u03a7': 'x',
  // Dotless / diacritic lookalikes
  '\u0131': 'i', // ı
  '\u00e0': 'a',
  '\u00e1': 'a',
  '\u00e2': 'a',
  '\u00e3': 'a',
  '\u00e4': 'a',
  '\u00e5': 'a',
  '\u00e7': 'c',
  '\u00e8': 'e',
  '\u00e9': 'e',
  '\u00ea': 'e',
  '\u00eb': 'e',
  '\u00ec': 'i',
  '\u00ed': 'i',
  '\u00ee': 'i',
  '\u00ef': 'i',
  '\u00f1': 'n',
  '\u00f2': 'o',
  '\u00f3': 'o',
  '\u00f4': 'o',
  '\u00f5': 'o',
  '\u00f6': 'o',
  '\u00f9': 'u',
  '\u00fa': 'u',
  '\u00fb': 'u',
  '\u00fc': 'u',
  '\u00fd': 'y',
  '\u00ff': 'y',
  // Fullwidth Latin & digits
  '\uff41': 'a',
  '\uff42': 'b',
  '\uff43': 'c',
  '\uff44': 'd',
  '\uff45': 'e',
  '\uff46': 'f',
  '\uff47': 'g',
  '\uff48': 'h',
  '\uff49': 'i',
  '\uff4a': 'j',
  '\uff4b': 'k',
  '\uff4c': 'l',
  '\uff4d': 'm',
  '\uff4e': 'n',
  '\uff4f': 'o',
  '\uff50': 'p',
  '\uff51': 'q',
  '\uff52': 'r',
  '\uff53': 's',
  '\uff54': 't',
  '\uff55': 'u',
  '\uff56': 'v',
  '\uff57': 'w',
  '\uff58': 'x',
  '\uff59': 'y',
  '\uff5a': 'z',
  '\uff10': '0',
  '\uff11': '1',
  '\uff12': '2',
  '\uff13': '3',
  '\uff14': '4',
  '\uff15': '5',
  '\uff16': '6',
  '\uff17': '7',
  '\uff18': '8',
  '\uff19': '9',
  '\uff0e': '.',
};

export interface HomographAnalysis {
  hasNonAscii: boolean;
  hasMixedScripts: boolean;
  scriptsDetected: string[];
  confusableChars: Array<{ char: string; codePoint: string; looksLike: string }>;
  skeleton: string;
}

function classifyScript(code: number): string {
  if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) return 'Latin';
  if (code >= 0x30 && code <= 0x39) return 'Digit';
  if (code === 0x2d || code === 0x2e) return 'Common';
  if (code >= 0x0400 && code <= 0x04ff) return 'Cyrillic';
  if (code >= 0x0370 && code <= 0x03ff) return 'Greek';
  if (code >= 0x00c0 && code <= 0x024f) return 'Latin-Extended';
  if (code >= 0xff00 && code <= 0xffef) return 'Fullwidth';
  if (code >= 0x0590 && code <= 0x05ff) return 'Hebrew';
  if (code >= 0x0600 && code <= 0x06ff) return 'Arabic';
  if (code >= 0x3040 && code <= 0x30ff) return 'Japanese';
  if (code >= 0x4e00 && code <= 0x9fff) return 'CJK';
  return 'Other';
}

export function analyzeHomographs(hostname: string): HomographAnalysis {
  const scripts = new Set<string>();
  const confusableChars: Array<{ char: string; codePoint: string; looksLike: string }> = [];
  let skeleton = '';
  let hasNonAscii = false;

  for (const ch of hostname) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x7f) hasNonAscii = true;

    const script = classifyScript(code);
    if (script !== 'Digit' && script !== 'Common') {
      scripts.add(script);
    }

    if (CONFUSABLE_MAP[ch]) {
      const mapped = CONFUSABLE_MAP[ch];
      skeleton += mapped;
      if (code > 0x7f) {
        confusableChars.push({
          char: ch,
          codePoint: `U+${code.toString(16).toUpperCase().padStart(4, '0')}`,
          looksLike: mapped,
        });
      }
    } else {
      skeleton += ch.toLowerCase();
    }
  }

  const substantiveScripts = Array.from(scripts).filter((s) => s !== 'Latin-Extended');
  const hasMixedScripts = substantiveScripts.length > 1;

  return {
    hasNonAscii,
    hasMixedScripts,
    scriptsDetected: Array.from(scripts),
    confusableChars,
    skeleton,
  };
}

// RFC 3492 minimal Punycode decoder for xn-- labels
const BASE = 36;
const TMIN = 1;
const TMAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > ((BASE - TMIN) * TMAX) >> 1) {
    d = Math.floor(d / (BASE - TMIN));
    k += BASE;
  }
  return Math.floor(k + ((BASE - TMIN + 1) * d) / (d + SKEW));
}

function decodeDigit(code: number): number {
  if (code >= 48 && code <= 57) return code - 22; // 0-9 -> 26-35
  if (code >= 65 && code <= 90) return code - 65; // A-Z -> 0-25
  if (code >= 97 && code <= 122) return code - 97; // a-z -> 0-25
  return BASE;
}

export function decodePunycodeLabel(label: string): string {
  if (!label.toLowerCase().startsWith('xn--')) return label;
  const input = label.slice(4);
  const output: number[] = [];
  const basicEnd = input.lastIndexOf('-');

  let index = 0;
  if (basicEnd > 0) {
    for (let i = 0; i < basicEnd; i++) {
      output.push(input.charCodeAt(i));
    }
    index = basicEnd + 1;
  }

  let n = INITIAL_N;
  let i = 0;
  let bias = INITIAL_BIAS;

  while (index < input.length) {
    const oldi = i;
    let w = 1;
    for (let k = BASE; ; k += BASE) {
      if (index >= input.length) return label;
      const digit = decodeDigit(input.charCodeAt(index++));
      if (digit >= BASE) return label;
      i += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
    }
    const outLen = output.length + 1;
    bias = adapt(i - oldi, outLen, oldi === 0);
    n += Math.floor(i / outLen);
    i %= outLen;
    if (n > 0x10ffff) return label;
    output.splice(i++, 0, n);
  }

  try {
    return String.fromCodePoint(...output);
  } catch {
    return label;
  }
}

export function decodePunycodeHostname(hostname: string): string {
  return hostname
    .split('.')
    .map((label) => (label.toLowerCase().startsWith('xn--') ? decodePunycodeLabel(label) : label))
    .join('.');
}
