import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Shield,
  ShieldAlert,
} from 'lucide-react';

interface LearningHubViewProps {
  onInspectUrl: (url: string) => void;
  onGoToPractice: () => void;
}

type LearnSection = 'overview' | 'techniques' | 'identify' | 'safety';

const TECHNIQUES = [
  {
    name: 'Subdomain spoofing',
    risk: 'High',
    example: 'https://paypal.com.account-verify.top/signin',
    explanation:
      'Attackers place a trusted brand name inside the subdomain prefix so it appears first in the address bar. The real owner is always the registrable domain directly before the first single "/".',
  },
  {
    name: 'IDN Homograph (Unicode lookalikes)',
    risk: 'High',
    example: 'https://аpple.com/icloud/verify-billing',
    explanation:
      'Substitutes visually identical letters from Cyrillic or Greek alphabets (such as Cyrillic "а" U+0430 instead of Latin "a"). Modern browsers often reveal these as "xn--" punycode domains.',
  },
  {
    name: 'Typosquatting & leet substitution',
    risk: 'High',
    example: 'https://www.m1cr0s0ft-login.xyz/office365/password-reset',
    explanation:
      'Registers subtle misspellings or swaps letters for similar-looking digits ("0" for "o", "1" for "l"/"i", "rn" for "m") paired with urgent login keywords.',
  },
  {
    name: '"@" credential authority trick',
    risk: 'High',
    example: 'https://chase.com@198.51.100.42:8443/online-banking',
    explanation:
      'In URL syntax, text before "@" is treated as username metadata and ignored for routing. The browser actually connects to the IP address or domain after "@".',
  },
  {
    name: 'Obfuscated IP address hosts',
    risk: 'High',
    example: 'http://2130706433/admin/login.php',
    explanation:
      'Encodes an IPv4 address as a decimal integer, hexadecimal, or octal number to slip past simple text filters while pointing to a raw server with no domain reputation.',
  },
  {
    name: 'URL shorteners hiding destinations',
    risk: 'Medium',
    example: 'https://bit.ly/3x9ClaimPrize',
    explanation:
      'Services like bit.ly or tinyurl.com mask the final website completely. Attackers combine them with urgent SMS delivery or refund lures to earn blind clicks.',
  },
  {
    name: 'File-extension TLD lures (.zip / .mov)',
    risk: 'High',
    example: 'https://dhl-express-parcel.zip/invoice_88412.exe',
    explanation:
      'Top-level domains like ".zip" and ".mov" resemble everyday file names, tricking readers into thinking a web link is a local archive or media attachment.',
  },
  {
    name: 'Open redirect query chaining',
    risk: 'High',
    example: 'https://auth-portal.work/sso?next=https://harvest-creds.top/login',
    explanation:
      'Uses parameters like "?next=", "?redirect=", or "?url=" to forward visitors to a completely different destination after the first click.',
  },
];

const ANATOMY_STEPS = [
  {
    step: 1,
    part: 'First single "/"',
    highlight: 'path',
    instruction: 'Find the first single "/" after the scheme (not the "//" after https:). Everything after it is just folder names controlled by the site owner.',
  },
  {
    step: 2,
    part: 'True registrable domain',
    highlight: 'domain',
    instruction: 'Read two labels to the left of that slash (three for country suffixes like .co.uk). Here the true owner is "account-verify.top" — NOT PayPal.',
  },
  {
    step: 3,
    part: 'Subdomain prefix',
    highlight: 'subdomain',
    instruction: 'Everything further left ("paypal.com.") can be freely created by the owner of "account-verify.top". Ignore brand names placed here.',
  },
  {
    step: 4,
    part: 'Scheme & padlock',
    highlight: 'scheme',
    instruction: 'HTTPS encrypts traffic in transit, which is essential — but attackers also get free HTTPS certificates. Always pair encryption checks with the real domain.',
  },
  {
    step: 5,
    part: 'Query parameters',
    highlight: 'query',
    instruction: 'Scan everything after "?" for external redirect targets ("redirect=", "next=") or suspiciously long encoded tokens.',
  },
];

export function LearningHubView({ onInspectUrl, onGoToPractice }: LearningHubViewProps) {
  const [section, setSection] = useState<LearnSection>('overview');
  const [anatomyStep, setAnatomyStep] = useState(0);

  const activeStep = ANATOMY_STEPS[anatomyStep];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Phishing Awareness &amp; Learning Hub
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Understand how deceptive URLs work, study real attack patterns, and build repeatable
            verification habits before clicking any link.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToPractice}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          Try Practice Lab
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Section tabs */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1624] p-1"
        role="tablist"
        aria-label="Learning sections"
      >
        {(
          [
            { id: 'overview', label: 'What is Phishing?' },
            { id: 'techniques', label: 'Common Techniques' },
            { id: 'identify', label: 'Identify Suspicious Links' },
            { id: 'safety', label: 'Online Safety Tips' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={section === tab.id}
            onClick={() => setSection(tab.id)}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === tab.id
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section 1: What is Phishing? */}
      {section === 'overview' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-100">
              How phishing works
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 max-w-3xl">
              Phishing is a form of social engineering where attackers impersonate a trusted bank,
              workplace, courier, or cloud service to trick people into revealing passwords, payment
              cards, one-time codes, or installing malware. Instead of breaking encryption, phishing
              targets human attention — usually through urgency, fear of account lockouts, or
              unexpected rewards.
            </p>

            {/* Clean inline lifecycle diagram */}
            <div className="pt-4 border-t border-slate-800">
              <div className="text-xs font-medium text-slate-400 mb-4">Typical phishing URL attack lifecycle</div>
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  {
                    num: '01',
                    title: 'Lure',
                    desc: 'Urgent email, SMS, or chat message claiming an account suspension, missed parcel, or invoice.',
                  },
                  {
                    num: '02',
                    title: 'Disguised Link',
                    desc: 'URL uses subdomain spoofing, typos, lookalike scripts, or shorteners to imitate a known brand.',
                  },
                  {
                    num: '03',
                    title: 'Fake Portal',
                    desc: 'Victim lands on a cloned login page (often with a valid HTTPS padlock) built to harvest input.',
                  },
                  {
                    num: '04',
                    title: 'Credential Theft',
                    desc: 'Submitted passwords, OTPs, or downloads are captured immediately for account takeover or fraud.',
                  },
                ].map((stage) => (
                  <div
                    key={stage.num}
                    className="rounded-md border border-slate-800 bg-[#090D16] p-4 space-y-1.5"
                  >
                    <div className="font-mono text-xs text-blue-400 tabular-nums">{stage.num}</div>
                    <h3 className="text-sm font-semibold text-slate-100">{stage.title}</h3>
                    <p className="text-xs leading-relaxed text-slate-400">{stage.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-2">
              <Lock className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-100">HTTPS does not mean safe</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Free TLS certificates allow attackers to run phishing pages over HTTPS with a
                browser padlock. Always inspect the domain name itself, not just the padlock.
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-2">
              <ShieldAlert className="h-4 w-4 text-red-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-100">Urgency is a signal</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Phrases like "account suspended in 24 hours" or "verify immediately" push you to skip
                reading the URL carefully before signing in.
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-2">
              <Shield className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-100">Why static URL analysis helps</h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Inspecting syntax, brand distance, Unicode scripts, and redirect parameters offline
                exposes structural deception without ever visiting the attacker’s server.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* Section 2: Common Phishing Techniques */}
      {section === 'techniques' && (
        <section className="grid gap-4 md:grid-cols-2">
          {TECHNIQUES.map((tech) => (
            <article
              key={tech.name}
              className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-100">{tech.name}</h2>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      tech.risk === 'High' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  >
                    {tech.risk} risk
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-400">{tech.explanation}</p>
                <code className="block overflow-x-auto whitespace-nowrap rounded-md border border-slate-800 bg-[#090D16] px-3 py-2 font-mono text-xs text-slate-200">
                  {tech.example}
                </code>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onInspectUrl(tech.example)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Inspect example in analyzer
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Section 3: Interactive Right-to-Left Domain Reader */}
      {section === 'identify' && (
        <section className="rounded-lg border border-slate-800 bg-[#0F1624] p-6 space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-100">
              How to read any URL in 5 steps (right to left)
            </h2>
            <p className="text-sm text-slate-400">
              Click through each step below to see how security analysts locate the true owner of a
              disguised link.
            </p>
          </div>

          {/* Interactive tokenized URL display */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#090D16] p-4 font-mono text-sm sm:text-base">
            <span
              className={`rounded px-1.5 py-1 transition-colors ${
                activeStep.highlight === 'scheme'
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'text-slate-500'
              }`}
            >
              https://
            </span>
            <span
              className={`rounded px-1.5 py-1 transition-colors ${
                activeStep.highlight === 'subdomain'
                  ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/50'
                  : 'text-slate-400'
              }`}
            >
              paypal.com.
            </span>
            <span
              className={`rounded px-1.5 py-1 transition-colors ${
                activeStep.highlight === 'domain'
                  ? 'bg-blue-500/25 text-blue-200 ring-1 ring-blue-400'
                  : 'text-slate-200'
              }`}
            >
              account-verify.top
            </span>
            <span
              className={`rounded px-1.5 py-1 transition-colors ${
                activeStep.highlight === 'path'
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                  : 'text-slate-400'
              }`}
            >
              /signin
            </span>
            <span
              className={`rounded px-1.5 py-1 transition-colors break-all ${
                activeStep.highlight === 'query'
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'text-slate-500'
              }`}
            >
              ?redirect=https://drop.example
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-[220px_1fr] sm:items-start">
            <div className="space-y-1.5" role="tablist" aria-label="Domain reading steps">
              {ANATOMY_STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  role="tab"
                  aria-selected={idx === anatomyStep}
                  onClick={() => setAnatomyStep(idx)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    idx === anatomyStep
                      ? 'bg-blue-600/20 text-blue-300'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  <span className="font-mono tabular-nums text-slate-500">0{s.step}</span>
                  <span>{s.part}</span>
                </button>
              ))}
            </div>

            <div className="space-y-3 border-t border-slate-800 pt-4 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0">
              <div className="text-xs font-mono text-blue-400">
                Step 0{activeStep.step} · {activeStep.part}
              </div>
              <p className="text-sm leading-relaxed text-slate-200 max-w-xl">
                {activeStep.instruction}
              </p>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAnatomyStep((prev) => (prev + 1) % ANATOMY_STEPS.length)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 cursor-pointer"
                >
                  Next step
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onInspectUrl('https://paypal.com.account-verify.top/signin?redirect=https://drop.example')
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Open full analysis
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 4: Online Safety Tips */}
      {section === 'safety' && (
        <div className="grid gap-5 lg:grid-cols-3">
          {[
            {
              title: 'Before you click',
              Icon: CheckCircle2,
              accent: 'text-emerald-400',
              tips: [
                'Hover over links on desktop or long-press on mobile to preview the true destination domain.',
                'Navigate manually using saved bookmarks instead of email or SMS login links.',
                'Confirm unexpected payment, payroll, or password requests through a separate phone call or official app.',
                'Never open unexpected executable (.exe, .apk, .msi) or script downloads sent by link.',
              ],
            },
            {
              title: 'Account & browser defense',
              Icon: Shield,
              accent: 'text-blue-400',
              tips: [
                'Enable multi-factor authentication (preferably passkeys or authenticator apps rather than SMS).',
                'Use a password manager — it refuses to autofill passwords on lookalike phishing domains.',
                'Keep your browser, operating system, and antivirus updated to block known malicious sites.',
                'Share suspected phishing URLs only in defanged form (hxxps://site[.]com) so teammates cannot click them.',
              ],
            },
            {
              title: 'If you already clicked',
              Icon: AlertTriangle,
              accent: 'text-amber-400',
              tips: [
                'Disconnect from the network immediately if you downloaded or ran an unexpected file.',
                'Change your password from a separate clean device and revoke active sessions or tokens.',
                'Contact your bank or card issuer right away if financial information was entered.',
                'Notify your IT or security team with a copy of the defanged URL and email headers.',
              ],
            },
          ].map((col) => {
            const Icon = col.Icon;
            return (
              <section
                key={col.title}
                className="rounded-lg border border-slate-800 bg-[#0F1624] p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${col.accent}`} aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-100">{col.title}</h2>
                </div>
                <ul className="divide-y divide-slate-800/80 border-t border-slate-800">
                  {col.tips.map((tip, idx) => (
                    <li key={idx} className="py-3 text-xs leading-relaxed text-slate-300">
                      {tip}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
