import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Time-based one-time passwords (RFC 6238, the format every authenticator
 * app speaks: HMAC-SHA1, 6 digits, 30 s steps) and single-use backup codes.
 * Pure helpers, no storage -- see `src/lib/twoFactor.ts` for that.
 */
export const TOTP_DIGITS = 6;
export const TOTP_STEP_SECONDS = 30;
/** Accept the previous/next step too, for clock drift between phone and server. */
export const TOTP_WINDOW = 1;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

/** Decodes base32 (case-insensitive, spaces/padding ignored); null if invalid. */
export function base32Decode(input: string): Buffer | null {
  const clean = input.replace(/[\s=]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) return null;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** 160-bit random secret, base32 as authenticator apps expect it. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpCounter(now: number = Date.now()): number {
  return Math.floor(now / 1000 / TOTP_STEP_SECONDS);
}

/** HOTP value (RFC 4226) for one counter, zero-padded. */
export function hotp(key: Buffer, counter: number, digits = TOTP_DIGITS): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", key).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const code = (mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(code).padStart(digits, "0");
}

export function totpCode(secret: string, now: number = Date.now()): string {
  const key = base32Decode(secret);
  if (!key) throw new Error("Invalid TOTP secret");
  return hotp(key, totpCounter(now));
}

/** Digits only, so "123 456" from a copied code still works. */
export function normalizeTotpInput(code: string): string {
  return code.replace(/\s/g, "");
}

/**
 * Checks a code against the current step ± TOTP_WINDOW. Returns the matched
 * counter (store it and reject anything <= it to stop replays) or null.
 */
export function verifyTotp(
  secret: string,
  code: string,
  now: number = Date.now(),
  minCounter = -1,
): number | null {
  const key = base32Decode(secret);
  const input = normalizeTotpInput(code);
  if (!key || !isTotpFormat(input)) return null;
  const current = totpCounter(now);
  for (let c = current - TOTP_WINDOW; c <= current + TOTP_WINDOW; c++) {
    if (c <= minCounter) continue;
    const expected = Buffer.from(hotp(key, c));
    if (timingSafeEqual(expected, Buffer.from(input))) return c;
  }
  return null;
}

/** otpauth:// link: opens the authenticator app directly on a phone. */
export function otpauthUri(secret: string, account: string, issuer: string): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

// ---- Backup codes ------------------------------------------------------

export const BACKUP_CODE_COUNT = 10;
// No 0/O/1/I/L to avoid misreading a printed code.
const BACKUP_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Codes like `K7QM-3XRP` (8 chars from 31 → ~40 bits each). */
export function generateBackupCodes(count = BACKUP_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(8);
    const chars = Array.from(bytes, (b) => BACKUP_ALPHABET[b % BACKUP_ALPHABET.length]);
    return `${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
  });
}

/** Upper-case, no spaces or dashes: "k7qm 3xrp" matches "K7QM-3XRP". */
export function normalizeBackupCode(code: string): string {
  return code.replace(/[\s-]/g, "").toUpperCase();
}

/**
 * Backup codes are random and high-entropy, so a plain SHA-256 is enough
 * (no bcrypt needed) -- the stored hashes don't reveal the codes.
 */
export function hashBackupCode(code: string): string {
  return createHash("sha256").update(normalizeBackupCode(code)).digest("hex");
}

/** Six digits → authenticator code; anything else is tried as backup code. */
export function isTotpFormat(code: string): boolean {
  return new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(normalizeTotpInput(code));
}
