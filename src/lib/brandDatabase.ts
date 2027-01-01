export interface BrandEntry {
  name: string;
  token: string;
  officialDomains: string[];
}

export const KNOWN_BRANDS: BrandEntry[] = [
  { name: 'PayPal', token: 'paypal', officialDomains: ['paypal.com', 'paypal.me', 'paypalobjects.com'] },
  { name: 'Apple', token: 'apple', officialDomains: ['apple.com', 'icloud.com', 'me.com'] },
  { name: 'Microsoft', token: 'microsoft', officialDomains: ['microsoft.com', 'live.com', 'office.com', 'outlook.com', 'microsoftonline.com', 'azure.com'] },
  { name: 'Google', token: 'google', officialDomains: ['google.com', 'gmail.com', 'youtube.com', 'googleapis.com', 'google.co.uk', 'google.co.in'] },
  { name: 'Amazon', token: 'amazon', officialDomains: ['amazon.com', 'amazon.co.uk', 'amazon.in', 'amazon.de', 'amazon.ca', 'aws.amazon.com'] },
  { name: 'Netflix', token: 'netflix', officialDomains: ['netflix.com'] },
  { name: 'Chase', token: 'chase', officialDomains: ['chase.com', 'jpmorganchase.com'] },
  { name: 'Bank of America', token: 'bankofamerica', officialDomains: ['bankofamerica.com', 'bofa.com'] },
  { name: 'Wells Fargo', token: 'wellsfargo', officialDomains: ['wellsfargo.com'] },
  { name: 'Citibank', token: 'citibank', officialDomains: ['citi.com', 'citibank.com'] },
  { name: 'Meta / Facebook', token: 'facebook', officialDomains: ['facebook.com', 'fb.com', 'meta.com', 'messenger.com'] },
  { name: 'Instagram', token: 'instagram', officialDomains: ['instagram.com'] },
  { name: 'WhatsApp', token: 'whatsapp', officialDomains: ['whatsapp.com', 'wa.me'] },
  { name: 'LinkedIn', token: 'linkedin', officialDomains: ['linkedin.com', 'lnkd.in'] },
  { name: 'GitHub', token: 'github', officialDomains: ['github.com', 'github.io', 'githubusercontent.com'] },
  { name: 'Dropbox', token: 'dropbox', officialDomains: ['dropbox.com', 'dropboxstatic.com'] },
  { name: 'Adobe', token: 'adobe', officialDomains: ['adobe.com', 'acrobat.com'] },
  { name: 'DocuSign', token: 'docusign', officialDomains: ['docusign.com', 'docusign.net'] },
  { name: 'FedEx', token: 'fedex', officialDomains: ['fedex.com'] },
  { name: 'DHL', token: 'dhl', officialDomains: ['dhl.com'] },
  { name: 'UPS', token: 'ups', officialDomains: ['ups.com'] },
  { name: 'USPS', token: 'usps', officialDomains: ['usps.com'] },
  { name: 'Stripe', token: 'stripe', officialDomains: ['stripe.com'] },
  { name: 'Coinbase', token: 'coinbase', officialDomains: ['coinbase.com'] },
  { name: 'Binance', token: 'binance', officialDomains: ['binance.com'] },
  { name: 'Steam', token: 'steampowered', officialDomains: ['steampowered.com', 'steamcommunity.com'] },
  { name: 'Discord', token: 'discord', officialDomains: ['discord.com', 'discord.gg', 'discordapp.com'] },
  { name: 'Slack', token: 'slack', officialDomains: ['slack.com'] },
  { name: 'Zoom', token: 'zoom', officialDomains: ['zoom.us', 'zoom.com'] },
  { name: 'Yahoo', token: 'yahoo', officialDomains: ['yahoo.com', 'ymail.com'] },
  { name: 'Spotify', token: 'spotify', officialDomains: ['spotify.com'] },
  { name: 'Airbnb', token: 'airbnb', officialDomains: ['airbnb.com'] },
  { name: 'Booking.com', token: 'booking', officialDomains: ['booking.com'] },
  { name: 'Shopify', token: 'shopify', officialDomains: ['shopify.com', 'myshopify.com'] },
  { name: 'Cloudflare', token: 'cloudflare', officialDomains: ['cloudflare.com'] },
  { name: 'Okta', token: 'okta', officialDomains: ['okta.com'] },
  { name: 'HDFC Bank', token: 'hdfcbank', officialDomains: ['hdfcbank.com'] },
  { name: 'ICICI Bank', token: 'icicibank', officialDomains: ['icicibank.com'] },
  { name: 'SBI', token: 'onlinesbi', officialDomains: ['onlinesbi.sbi', 'sbi.co.in'] },
  { name: 'American Express', token: 'americanexpress', officialDomains: ['americanexpress.com', 'amex.com'] },
  { name: 'X / Twitter', token: 'twitter', officialDomains: ['x.com', 'twitter.com', 't.co'] },
  { name: 'Outlook', token: 'outlook', officialDomains: ['outlook.com', 'office365.com'] },
];

export const URL_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'is.gd',
  'rb.gy',
  'cutt.ly',
  'ow.ly',
  'rebrand.ly',
  'shorturl.at',
  'buff.ly',
  's.id',
  'goo.gl',
  'tiny.cc',
  'bl.ink',
  'lnkd.in',
  'v.gd',
  'shrtco.de',
]);

export const SUSPICIOUS_TLDS = new Set([
  'zip',
  'mov',
  'top',
  'xyz',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'click',
  'work',
  'support',
  'rest',
  'loan',
  'buzz',
  'surf',
  'icu',
  'vip',
  'sbs',
  'cfd',
  'cam',
  'quest',
  'beauty',
  'hair',
  'monster',
  'pw',
  'cc',
  'ws',
  'kim',
  'country',
  'gdn',
  'mom',
  'xin',
  'live',
  'info',
  'online',
  'site',
  'link',
  'club',
]);

/**
 * Normalize leet-speak and visual digraph substitutions used in typosquatting
 * (e.g., "paypa1" -> "paypal", "arnazon" -> "amazon", "m1cr0s0ft" -> "microsoft").
 */
export function normalizeLookalike(input: string): string {
  return input
    .toLowerCase()
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/cl/g, 'd')
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/6/g, 'g')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

/**
 * Same as normalizeLookalike, except maps "1" to "i" so both "paypa1" and "m1crosoft" match cleanly.
 */
export function normalizeLookalikeAltI(input: string): string {
  return normalizeLookalike(input.replace(/1/g, 'i'));
}

export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}
