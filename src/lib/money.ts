/**
 * Uang: kolom `Decimal(19, 2)` dibaca runtime Prisma 8 sebagai string desimal
 * (mis. `"1234.50"`). Semua aritmatika di sini memakai sen (BigInt) supaya
 * tidak ada galat pembulatan float — jangan pernah menghitung uang dengan
 * `number` / `parseFloat`.
 */

/** Ubah input uang (string `"1234.50"` atau number dari form) menjadi sen. */
export function parseMoneyToCents(value: string | number): bigint | null {
  const text = typeof value === 'number' ? String(value) : value.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const whole = BigInt(match[1]);
  const frac = (match[2] ?? '').padEnd(2, '0');
  return whole * 100n + BigInt(frac);
}

/** Ubah sen menjadi string desimal siap tulis ke kolom Decimal(19, 2). */
export function centsToDecimal(cents: bigint): string {
  const sign = cents < 0n ? '-' : '';
  const abs = cents < 0n ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

/** Tambah dua string desimal, hasil string desimal 2 digit. */
export function addDecimal(a: string, b: string): string {
  const ca = parseMoneyToCents(a);
  const cb = parseMoneyToCents(b);
  if (ca === null || cb === null) throw new Error('Nilai uang tidak valid.');
  return centsToDecimal(ca + cb);
}

/** Kurang dua string desimal, hasil string desimal 2 digit. */
export function subtractDecimal(a: string, b: string): string {
  const ca = parseMoneyToCents(a);
  const cb = parseMoneyToCents(b);
  if (ca === null || cb === null) throw new Error('Nilai uang tidak valid.');
  return centsToDecimal(ca - cb);
}
