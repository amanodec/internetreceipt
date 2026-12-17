import { parse } from 'tldts';

export const RULES = 'tldts-7.6.9-icann-v1';

export function canonicalSite(input: string | undefined): string | null {
  if (!input || input.length > 65536) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (host.length > 253 || !host.split('.').every(label =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
    const result = parse(host, {allowPrivateDomains: false, validateHostname: true});
    return result.isIcann && !result.isIp && result.domain ? result.domain : null;
  } catch {
    return null;
  }
}

export function exclusionKey(input: string): string | null {
  const host = input.trim();
  if (!host || host.length > 253 || /[\s/:?#@\\%]/u.test(host)) return null;
  return canonicalSite('https://' + host);
}
