import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Generates a cryptographically random CareDose Health ID (`CD-XXXX-XXXX-XXXX`)
 * with 11 random alphanumeric characters and a 12th Mod-36 weighted check character
 * (weights 1, 3), matching `public.is_valid_caredose_health_id`.
 */
export function generateHealthId(): string {
  const bytes = randomBytes(11);
  let payload = '';
  let sum = 0;

  for (let i = 0; i < 11; i += 1) {
    const idx = bytes[i] % 36;
    const ch = ALPHABET[idx];
    payload += ch;
    const weight = (i + 1) % 2 === 1 ? 1 : 3;
    sum += idx * weight;
  }

  const checkIdx = (36 - (sum % 36)) % 36;
  const full = `${payload}${ALPHABET[checkIdx]}`;
  return `CD-${full.slice(0, 4)}-${full.slice(4, 8)}-${full.slice(8, 12)}`;
}

export function isValidHealthIdFormat(healthId: string): boolean {
  if (!/^CD-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(healthId)) {
    return false;
  }
  const clean = healthId.slice(3).replace(/-/g, '');
  let sum = 0;
  for (let i = 0; i < 11; i += 1) {
    const idx = ALPHABET.indexOf(clean[i]);
    if (idx < 0) return false;
    const weight = (i + 1) % 2 === 1 ? 1 : 3;
    sum += idx * weight;
  }
  const expectedIdx = (36 - (sum % 36)) % 36;
  return clean[11] === ALPHABET[expectedIdx];
}

export function maskHealthId(healthId: string): string {
  const last4 = healthId.slice(-4);
  return `CD-****-****-${last4}`;
}
