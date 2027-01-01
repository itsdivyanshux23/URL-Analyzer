import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeUrl, calculateShannonEntropy } from './analyzer';
import { parseUrlSafely, defangUrl, detectIpHost, splitDomainParts } from './urlParser';
import { analyzeHomographs, decodePunycodeHostname } from './homographs';
import { sanitizeCsvCell, parseBatchInput, resultsToCsv } from './batchExport';
import { PRACTICE_SCENARIOS } from './practiceScenarios';

test('parses and splits multi-part TLDs accurately', () => {
  const parts = splitDomainParts('login.secure.example.co.uk', false);
  assert.equal(parts.tld, 'co.uk');
  assert.equal(parts.domainLabel, 'example');
  assert.equal(parts.registrableDomain, 'example.co.uk');
  assert.equal(parts.subdomain, 'login.secure');
  assert.equal(parts.subdomainDepth, 2);
});

test('detects IPv4, decimal, hex, and octal obfuscated IP hosts', () => {
  assert.deepEqual(detectIpHost('198.51.100.42'), { isIp: true, kind: 'ipv4' });
  assert.deepEqual(detectIpHost('2130706433'), { isIp: true, kind: 'decimal' });
  assert.deepEqual(detectIpHost('0x7f.0.0.1'), { isIp: true, kind: 'hex' });
  assert.deepEqual(detectIpHost('0177.0.0.1'), { isIp: true, kind: 'octal' });
  assert.deepEqual(detectIpHost('example.com'), { isIp: false, kind: null });
});

test('normalizes defanged IOC notation and generates defanged output', () => {
  const parsed = parseUrlSafely('hxxps://www[.]paypa1[.]com/webscr/confirm-otp');
  assert.equal(parsed.wasDefanged, true);
  assert.equal(parsed.scheme, 'https');
  assert.equal(parsed.hostname, 'www.paypa1.com');
  assert.equal(defangUrl('https://evil.example/login'), 'hxxps://evil[.]example/login');
});

test('detects subdomain spoofing with high risk score', () => {
  const res = analyzeUrl('https://paypal.com.account-verify.top/signin?redirect=https://drop.example');
  assert.equal(res.verdict, 'high');
  assert.ok(res.riskScore >= 70, `expected high score >= 70, got ${res.riskScore}`);
  assert.equal(res.parsed.registrableDomain, 'account-verify.top');
  assert.equal(res.brandMatch?.brandName, 'PayPal');
  assert.equal(res.brandMatch?.matchType, 'subdomain_spoof');
  assert.ok(res.signals.some((s) => s.id === 'open_redirect_param'));
});

test('detects leet-speak typosquatting against official brands', () => {
  const res = analyzeUrl('https://www.m1cr0s0ft-login.xyz/office365/password-reset');
  assert.equal(res.verdict, 'high');
  assert.equal(res.brandMatch?.brandName, 'Microsoft');
  assert.equal(res.brandMatch?.matchType, 'typosquat');
});

test('detects Cyrillic Unicode homograph impersonation and punycode', () => {
  const homo = analyzeHomographs('\u0430pple.com');
  assert.equal(homo.hasMixedScripts, true);
  assert.equal(homo.skeleton, 'apple.com');

  const res = analyzeUrl('https://\u0430pple.com/icloud/verify-billing');
  assert.equal(res.verdict, 'high');
  assert.equal(res.brandMatch?.brandName, 'Apple');
  assert.equal(res.brandMatch?.matchType, 'homograph');

  // Punycode for Cyrillic "а" + "pple.com"
  const decoded = decodePunycodeHostname('xn--pple-43d.com');
  assert.equal(decoded, '\u0430pple.com');
});

test('detects deceptive @ credential prefix with IP host', () => {
  const res = analyzeUrl('https://chase.com@198.51.100.42:8443/online-banking');
  assert.equal(res.verdict, 'high');
  assert.equal(res.parsed.userinfo, 'chase.com');
  assert.equal(res.parsed.hostname, '198.51.100.42');
  assert.ok(res.signals.some((s) => s.id === 'userinfo_at_trick'));
  assert.ok(res.signals.some((s) => s.id === 'ip_address_host'));
  assert.ok(res.signals.some((s) => s.id === 'nonstandard_port'));
});

test('flags dangerous javascript: and data: schemes as critical', () => {
  const res = analyzeUrl('javascript:alert(1)');
  assert.equal(res.verdict, 'high');
  assert.ok(res.riskScore >= 90);
  assert.equal(res.parsed.isDangerousScheme, true);
});

test('flags .zip file-extension TLD and executable downloads', () => {
  const res = analyzeUrl('https://dhl-express-parcel.zip/invoice_88412.exe');
  assert.equal(res.verdict, 'high');
  assert.ok(res.signals.some((s) => s.id === 'suspicious_tld'));
  assert.ok(res.signals.some((s) => s.id === 'risky_download'));
});

test('recognizes official legitimate domains as low risk', () => {
  const gh = analyzeUrl('https://github.com/login');
  assert.equal(gh.verdict, 'low');
  assert.equal(gh.brandMatch?.matchType, 'exact_official');

  const aws = analyzeUrl('https://aws.amazon.com/billing/');
  assert.equal(aws.verdict, 'low');
  assert.equal(aws.brandMatch?.brandName, 'Amazon');
  assert.equal(aws.brandMatch?.matchType, 'exact_official');

  const docs = analyzeUrl('https://docs.google.com/document/d/1exampleChecklist/edit');
  assert.equal(docs.verdict, 'low');
  assert.equal(docs.brandMatch?.matchType, 'exact_official');
});

test('returns parse error cleanly for empty or invalid inputs', () => {
  assert.ok(analyzeUrl('   ').parsed.parseError);
  assert.ok(analyzeUrl('not a url').parsed.parseError);
});

test('calculates Shannon entropy deterministically and avoids English false positives', () => {
  assert.equal(calculateShannonEntropy('aaaa'), 0);
  assert.ok(calculateShannonEntropy('x9q8k2m4l7') > 3);

  const readable = analyzeUrl('https://paypal.com.account-verify.top/signin');
  assert.equal(readable.signals.some((s) => s.id === 'high_entropy_host'), false);

  const dga = analyzeUrl('https://xj9q82k4l9.com/login');
  assert.equal(dga.signals.some((s) => s.id === 'high_entropy_host'), true);
});

test('defangs nested schemes inside query parameters', () => {
  assert.equal(
    defangUrl('https://evil.top/login?redirect=https://other.example'),
    'hxxps://evil[.]top/login?redirect=hxxps://other[.]example'
  );
});

test('neutralizes CSV formula injection and parses batch lines cleanly', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
  const parsed = parseBatchInput('url,notes\nhttps://example.com,ok\nhttps://example.com,dup\n# comment\nhttps://evil.top');
  assert.deepEqual(parsed, ['https://example.com', 'https://evil.top']);
  const csv = resultsToCsv([analyzeUrl('https://github.com/login')]);
  assert.ok(csv.includes('Registrable Domain'));
  assert.ok(csv.includes('github.com'));
});

test('assigns Medium Risk label and computes category score breakdown', () => {
  const shortened = analyzeUrl('https://bit.ly/3x9ClaimPrize');
  assert.equal(shortened.verdict, 'suspicious');
  assert.equal(shortened.verdictLabel, 'Medium Risk');
  assert.ok(shortened.categoryScores.length > 0);
  assert.ok(shortened.categoryScores.some((c) => c.category === 'Obfuscation' && c.points > 0));
});

test('practice scenarios align with live analyzer verdicts', () => {
  for (const scenario of PRACTICE_SCENARIOS) {
    const res = analyzeUrl(scenario.url);
    assert.equal(res.parsed.parseError, undefined, `Scenario ${scenario.id} failed to parse`);
    if (scenario.expectedVerdict === 'legitimate') {
      assert.equal(res.verdict, 'low', `Legitimate scenario ${scenario.id} scored ${res.riskScore} (${res.verdict})`);
    } else {
      assert.notEqual(res.verdict, 'low', `Phishing scenario ${scenario.id} unexpectedly scored low (${res.riskScore})`);
    }
  }
});
