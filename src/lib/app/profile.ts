
export type ProfileLinks = { website?: string; x?: string; telegram?: string };
export type Profile = { links: ProfileLinks; description: string; timestamp: number };

export const MAX_DESCRIPTION = 280;
export const PROFILE_MAX_AGE_SECONDS = 600;

export function profileMessage(coin: string, p: Profile): string {
  return [
    'TURRET coin profile update',
    `Coin: ${coin.toLowerCase()}`,
    `Website: ${p.links.website ?? ''}`,
    `X: ${p.links.x ?? ''}`,
    `Telegram: ${p.links.telegram ?? ''}`,
    `Description: ${p.description}`,
    `Time: ${p.timestamp}`,
  ].join('\n');
}

const httpsUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.toString() : null;
  } catch {
    return null;
  }
};

export function cleanLinks(raw: unknown): ProfileLinks | string {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out: ProfileLinks = {};
  const str = (k: string) => (typeof r[k] === 'string' ? (r[k] as string).trim() : '');
  const web = str('website');
  if (web) {
    const u = httpsUrl(web);
    if (!u || u.length > 200) return 'website must be an https link';
    out.website = u;
  }
  const x = str('x').replace(/^@/, '');
  if (x) {
    const m = x.match(/^(?:https:\/\/(?:x|twitter)\.com\/)?([A-Za-z0-9_]{1,15})\/?$/);
    if (!m) return 'x must be a handle or an x.com link';
    out.x = `https://x.com/${m[1]}`;
  }
  const tg = str('telegram').replace(/^@/, '');
  if (tg) {
    const m = tg.match(/^(?:https:\/\/t\.me\/)?([A-Za-z0-9_+]{3,64})\/?$/);
    if (!m) return 'telegram must be a handle or a t.me link';
    out.telegram = `https://t.me/${m[1]}`;
  }
  return out;
}

export function cleanText(v: unknown): string {
  return typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim() : '';
}
