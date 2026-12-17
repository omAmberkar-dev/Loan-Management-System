/* Date helpers. Dates are held as ISO yyyy-mm-dd and shown as dd-mm-yyyy (ARCHITECTURE section 2). */

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function isoToDisplay(iso: string | null | undefined): string {
  return ISO.test(iso || '') ? `${iso!.slice(8, 10)}-${iso!.slice(5, 7)}-${iso!.slice(0, 4)}` : '';
}

/* Keeps digits only and inserts the dashes while the person types: 01022020 -> 01-02-2020. */
export function maskDisplayDate(raw: unknown): string {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}-${d.slice(2)}`;
  return `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`;
}

/* dd-mm-yyyy -> ISO, or '' when it is not a real calendar date. */
export function displayToIso(text: string | null | undefined): string {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text || '');
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  const real = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d;
  return real && y >= 1900 && y <= 2100 ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

/* Every date and time is shown in IST (Asia/Kolkata), whatever the browser's own time zone is. */
const IST = 'Asia/Kolkata';

/* Calendar date (yyyy-mm-dd) in IST, of a Date or ISO timestamp. */
export function localDateIso(value: Date | string | number = new Date()): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/* 05-Mar-2026, for the register's Created On column. */
export function formatDay(value: Date | string | number): string {
  const iso = localDateIso(value);
  return iso ? `${iso.slice(8, 10)}-${MONTHS[Number(iso.slice(5, 7)) - 1]}-${iso.slice(0, 4)}` : '';
}

/* 05-Mar-2026 14:05, in IST. */
export function formatDateTime(value: Date | string | number): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: IST, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  return `${formatDay(d)} ${time}`;
}
