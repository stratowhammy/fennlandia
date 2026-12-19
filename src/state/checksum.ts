/**
 * Client-side SHA-256 tamper-evident checksum over:
 * (studentCode|tier|masteryPoints|cashCents|netWorthCents|teacherSalt)
 * Works offline via Web Crypto API with deterministic fallback in non-HTTPS test environments.
 */

export const DEFAULT_TEACHER_SALT = 'LEDGER-TO-LAUNCH-2026-ZERO-PII';

export interface ChecksumPayload {
  studentCode: string;
  tier: number;
  masteryPoints: number;
  cashCents: number;
  netWorthCents: number;
}

export function buildCanonicalChecksumInput(
  payload: ChecksumPayload,
  salt: string = DEFAULT_TEACHER_SALT
): string {
  return [
    payload.studentCode.trim().toUpperCase(),
    String(payload.tier),
    String(payload.masteryPoints),
    String(payload.cashCents),
    String(payload.netWorthCents),
    salt,
  ].join('|');
}

export async function computeSha256Hex(
  payload: ChecksumPayload,
  salt: string = DEFAULT_TEACHER_SALT
): Promise<string> {
  const input = buildCanonicalChecksumInput(payload, salt);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    const bytes = new Uint8Array(buffer);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash only if Web Crypto is unavailable
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function shortHash(hex: string): string {
  return hex.slice(0, 12).toUpperCase();
}
