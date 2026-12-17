/*
 * Amounts as an operator types them ("10 lacs", "10L", "10T", "1 crore", "20,00,000") turned into the
 * plain number the API stores, and back into Indian grouping for display. The API never sees commas,
 * symbols or suffixes. Ported from LAS (src/utils/amount.js).
 *
 * H is hundreds; T and K are both thousands (10T = 10,000). Anything that cannot be read
 * unambiguously is an error, not a guess: "10M", "1,5", "10 L L".
 */

const UNITS: Record<string, number> = {
  h: 1e2, hundred: 1e2,
  k: 1e3, t: 1e3, thousand: 1e3,
  l: 1e5, lac: 1e5, lacs: 1e5, lakh: 1e5, lakhs: 1e5,
  cr: 1e7, crore: 1e7, crores: 1e7,
};

/* Commas are accepted only where a grouping puts them: Indian (1,01,00,000) or international (10,100,000). */
const GROUPED = /^(\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d+)?$/;

export type ParsedAmount = { value: number | null; error?: undefined } | { value?: undefined; error: string };

/* { value } for a readable amount (null when empty), { error } otherwise. */
export function parseAmount(input: string | number | null | undefined): ParsedAmount {
  const raw = String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(₹|rs\.?|inr)\s*/, '');
  if (!raw) return { value: null };
  const m = /^([\d.,]+)\s*([a-z]*)$/.exec(raw);
  if (!m) return { error: 'Enter an amount such as 2000000, 20,00,000, 10L or 1 crore.' };
  const [, digits, unit] = m;
  if (digits.includes(',') && !GROUPED.test(digits)) return { error: 'Check the comma grouping, e.g. 20,00,000.' };
  if (!/^\d+(\.\d+)?$/.test(digits.replace(/,/g, ''))) return { error: 'Enter one number, e.g. 10.5L.' };
  if (unit && !UNITS[unit]) return { error: `"${unit}" is not a recognised unit. Use H, K/T, L/lakh or crore.` };
  const value = Number(digits.replace(/,/g, '')) * (UNITS[unit] || 1);
  const paise = Math.round(value * 100);
  if (Math.abs(value * 100 - paise) > 1e-6) return { error: 'Amounts can have at most two decimal places (paise).' };
  return { value: paise / 100 };
}

/* 1000000 → "10,00,000". Paise only when present. The value only, never a currency symbol. */
export const indian = (n: number | null | undefined): string =>
  n == null || Number.isNaN(n)
    ? ''
    : new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);
