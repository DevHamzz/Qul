import { createHash, randomInt, timingSafeEqual } from 'crypto';

/** No 0/O/1/I/L so a code read from an email is hard to mistype. 31 symbols x 8 = ~39 bits; attempts are capped server-side. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const RESET_TTL_MS = 30 * 60_000;
export const MAX_ATTEMPTS = 5;
export const MAX_REQUESTS_PER_HOUR = 3;

export const generateCode = (len = 8) => Array.from({ length: len }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normaliseCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Bound to the user so a code is useless for any other account. */
export const hashCode = (userId: string, code: string) => createHash('sha256').update(`${userId}:${normaliseCode(code)}`).digest('hex');
export const hashesEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
