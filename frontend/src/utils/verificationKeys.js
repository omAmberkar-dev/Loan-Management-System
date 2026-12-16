/*
 * What each FS TPI check looks at in the form, and the value it was run for. A check counts as done only while the form
 * still holds exactly that value, so editing a verified number (or, for the bank account, its IFSC or holder name) takes
 * the tick away. The formats are LAS's (server/services/identity-verification.mjs); the backend checks them again.
 */
const text = (v) => String(v ?? '').trim();

export const CHECKS = {
  PAN: { label: 'PAN', pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/, normalize: (v) => text(v).toUpperCase() },
  GSTIN: { label: 'GSTIN', pattern: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, normalize: (v) => text(v).toUpperCase() },
  AADHAAR: { label: 'Aadhaar number', pattern: /^[2-9]\d{11}$/, normalize: (v) => text(v).replace(/\s/g, '') },
  UDYAM: { label: 'Udyam registration number', pattern: /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/, normalize: (v) => text(v).replace(/\s/g, '').toUpperCase() },
  BANK: { label: 'bank account number', pattern: /^\d{6,17}$/, normalize: (v) => text(v).replace(/\D/g, '') },
};

/* The form's value for a check, as the service takes it. */
export function valueOf(type, form) {
  const raw = { GSTIN: form.gstRows?.[0]?.gstNo, PAN: form.t_pan, AADHAAR: form.cu_aadhaar, UDYAM: form.cu_udyam, BANK: form.b_account }[type];
  return CHECKS[type].normalize(raw);
}

/* The key a verification is stored under: '' when the value is not complete enough to verify. */
export function keyOf(type, form) {
  const value = valueOf(type, form);
  if (!CHECKS[type].pattern.test(value)) return '';
  if (type === 'AADHAAR') return `${value}|${text(form.cu_dob)}`;
  if (type !== 'BANK') return value;
  return `${value}|${text(form.b_ifsc).toUpperCase()}|${text(form.b_holder).toUpperCase()}`;
}

export const isVerified = (type, form) => {
  const key = keyOf(type, form);
  return Boolean(key) && form.verified?.[type] === key;
};
