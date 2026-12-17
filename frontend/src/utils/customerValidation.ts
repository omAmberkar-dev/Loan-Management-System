/*
 * Field checks for the customer form, ported from the reference HTML (ALWAYS_REQUIRED_IDS and
 * FORMAT_RULES). Returns { fieldKey: message }; an empty object means the form is valid.
 * `gst.<n>` keys point at a GST row.
 */
import { phoneRuleFor } from '../data/countryCodes.ts';
import { localDateIso } from './dates.ts';
import type { CustomerForm, VerificationType } from '../types/customer.ts';
import { CHECKS, isVerified } from './verificationKeys.ts';

export const MANDATORY = 'This field is mandatory';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9][0-9]{9}$/;
const POSTAL = /^[1-9][0-9]{5}$/;
export const PAN = /^[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}$/;
export const GSTIN = /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z]{1}[1-9A-Za-z]{1}Z[0-9A-Za-z]{1}$/;

const REQUIRED = [
  'partnerType', 'clientName1', 'p_address1', 'p_district', 'p_city', 'p_stateCode', 'p_country', 'p_postalCode',
  'c_rm', 'c_mobile1', 'c_email1', 'cu_msme', 'cp_name', 'cp_mobile1', 'cp_email', 't_pan', 't_tan', 't_lei',
  'o_coiDate', 'o_doi', 'o_legal', 'o_category', 'o_ucic', 'r_score', 'r_agency', 'sg_list', 'sg_bizType',
];
// Required only when the secondary address is not "same as primary".
const REQUIRED_SECONDARY = ['s_address1', 's_city', 's_stateCode', 's_country', 's_postalCode'];

const FORMATS: Record<string, [RegExp, string]> = {
  t_pan: [PAN, 'Invalid PAN format (expected e.g. ABCDE1234F)'],
  c_email1: [EMAIL, 'Invalid email format'],
  cp_email: [EMAIL, 'Invalid email format'],
  cp_mobile1: [MOBILE, 'Enter a valid 10-digit mobile number'],
  p_postalCode: [POSTAL, 'Enter a valid 6-digit postal code'],
  s_postalCode: [POSTAL, 'Enter a valid 6-digit postal code'],
};

export const isRegisteredEntity = (legal: string) => legal === '01' || legal === '02';
export const isIndividual = (type: string) => type === '1';
export const isOrganization = (type: string) => type === '2';

/* The Customer Portal's rule (data/vendorTypes.js): a registered MSME gives its Udyam number, any other chosen status its CIN. */
export const udyamApplies = (msme: string) => msme === 'Registered';
export const cinApplies = (msme: unknown) => String(msme ?? '').trim() !== '' && msme !== 'Registered';
export const CIN_PATTERN = /^[A-Za-z0-9]{21}$/;
export const AADHAAR = /^[2-9]\d{11}$/;
export const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT = /^\d{6,17}$/;
export const MIN_AGE = 21;

/* Key individuals by legal constitution (Customer Portal: Partner, Director, Co-Parcener, Trustee). LLP has no LMS code. */
const ROLES: Record<string, string> = { '01': 'Director', '02': 'Director', '05': 'Partner', '06': 'Trustee', '07': 'Co-Parcener' };
export const roleOf = (legal: string): { singular: string; plural: string } | null => {
  const singular = ROLES[legal];
  return singular ? { singular, plural: `${singular}s` } : null;
};
export const MAX_INDIVIDUALS = 20;

/* Whole years from an ISO birth date to today. */
export function ageOf(iso: string, today = new Date()): number {
  const [y, m, d] = String(iso).split('-').map(Number);
  return today.getFullYear() - y - (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d) ? 1 : 0);
}

const blank = (v: unknown) => String(v ?? '').trim() === '';

const fieldOf = (form: CustomerForm, key: string): unknown => (form as unknown as Record<string, unknown>)[key];

export function validateField(key: string, form: CustomerForm): string {
  const val = String(fieldOf(form, key) ?? '').trim();
  const needed = REQUIRED.includes(key) || (!form.s_same && REQUIRED_SECONDARY.includes(key));
  if (val === '') return needed ? MANDATORY : '';
  if (key === 'c_mobile1') {
    const phone = phoneRuleFor(form.c_phoneCode);
    return phone.pattern.test(val.replace(/\s/g, '')) ? '' : phone.message;
  }
  const rule = FORMATS[key];
  if (rule && !rule[0].test(val)) return rule[1];
  return '';
}

/* `services`: the FS TPI checks set up on the server. A set-up check that applies must be verified to continue. */
export function validateCustomer(form: CustomerForm, { services = [] }: { services?: string[] } = {}): Record<string, string> {
  const errors: Record<string, string> = {};
  const keys = [...REQUIRED, ...(form.s_same ? [] : REQUIRED_SECONDARY), ...Object.keys(FORMATS), 'c_mobile1'];
  [...new Set(keys)].forEach((key) => {
    const msg = validateField(key, form);
    if (msg) errors[key] = msg;
  });

  if (isRegisteredEntity(form.o_legal)) {
    if (blank(form.o_regNo)) errors.o_regNo = MANDATORY;
  }
  // CIN: the existing rule (Private / Public Limited) or the portal's (any MSME status but Registered).
  if (isRegisteredEntity(form.o_legal) || cinApplies(form.cu_msme)) {
    if (blank(form.o_cin)) errors.o_cin = MANDATORY;
  }
  if (!blank(form.o_cin) && !CIN_PATTERN.test(form.o_cin.trim())) errors.o_cin = 'Enter a valid 21-character CIN';
  if (udyamApplies(form.cu_msme) && blank(form.cu_udyam)) errors.cu_udyam = MANDATORY;

  // Customer type decides: an Individual gives Aadhaar (and optionally a date of birth), an Organization its year of establishment.
  if (isIndividual(form.partnerType)) {
    const aadhaar = String(form.cu_aadhaar ?? '').replace(/\s/g, '');
    if (!aadhaar) errors.cu_aadhaar = MANDATORY;
    else if (!AADHAAR.test(aadhaar)) errors.cu_aadhaar = 'Enter a valid 12-digit Aadhaar number';
    if (!blank(form.cu_dob)) {
      if (form.cu_dob > localDateIso()) errors.cu_dob = 'The date of birth cannot be in the future';
      else if (ageOf(form.cu_dob) < MIN_AGE) errors.cu_dob = `The customer must be at least ${MIN_AGE} years old`;
    }
  }
  if (isOrganization(form.partnerType)) {
    const year = String(form.cu_year ?? '').trim();
    if (!year) errors.cu_year = MANDATORY;
    else if (!(/^\d{4}$/.test(year) && +year >= 1800 && +year <= new Date().getFullYear())) errors.cu_year = 'Enter a valid year';
  }

  // Bank details are optional (as in the portal); each one filled in is checked.
  if (!blank(form.b_account) && !ACCOUNT.test(form.b_account.trim())) errors.b_account = 'Enter a valid 6–17 digit account number (digits only)';
  if (!blank(form.b_ifsc) && !IFSC.test(form.b_ifsc.trim().toUpperCase())) errors.b_ifsc = 'Enter a valid IFSC, e.g. HDFC0001234';

  // Key individuals, for the legal constitutions that have them (the portal's missingForPeople, without its PAN verification).
  const role = roleOf(form.o_legal);
  if (role) {
    const people = form.people ?? [];
    if (people.length === 0) errors['people'] = `At least one ${role.singular} is required`;
    people.forEach((p, i) => {
      [['pan', p.pan], ['name', p.name], ['mobile', p.mobile], ['addressLine1', p.addressLine1], ['pinCode', p.pinCode], ['city', p.city], ['state', p.state]]
        .forEach(([k, v]) => { if (blank(v)) errors[`people.${i}.${k}`] = MANDATORY; });
      if (!blank(p.pan) && !PAN.test(p.pan.trim().toUpperCase())) errors[`people.${i}.pan`] = 'Invalid PAN format (expected e.g. ABCDE1234F)';
      if (!blank(p.mobile) && !MOBILE.test(p.mobile.trim())) errors[`people.${i}.mobile`] = 'Enter a valid 10-digit mobile number';
      if (!blank(p.pinCode) && !/^\d{6}$/.test(p.pinCode.trim())) errors[`people.${i}.pinCode`] = 'Enter a valid 6-digit PIN code';
      const a = String(p.aadhaar ?? '').replace(/\s/g, '');
      if (a && !AADHAAR.test(a)) errors[`people.${i}.aadhaar`] = 'Enter a valid 12-digit Aadhaar number';
    });
  }

  const mustVerify = (type: VerificationType, key: string) => {
    if (services.includes(type) && !errors[key] && !isVerified(type, form) && String(key === 'gst.0' ? form.gstRows?.[0]?.gstNo : fieldOf(form, key)).trim()) {
      errors[key] = `The ${CHECKS[type].label} has to be verified to continue.`;
    }
  };

  const gst = form.gstRows ?? [];
  if (!gst.some((r) => !blank(r.gstNo))) {
    errors['gst.0'] = MANDATORY;
  } else {
    gst.forEach((r, i) => {
      if (!blank(r.gstNo) && !GSTIN.test(r.gstNo.trim())) {
        errors[`gst.${i}`] = 'Invalid GSTIN format (expected 15 characters, e.g. 27ABCDE1234F1Z5)';
      }
    });
  }

  const lists: [string, RegExp, string][] = [
    ['c_phones', MOBILE, 'Enter a valid 10-digit mobile number'], ['cp_phones', MOBILE, 'Enter a valid 10-digit mobile number'],
    ['c_emails', EMAIL, 'Invalid email format'], ['cp_emails', EMAIL, 'Invalid email format'],
  ];
  lists.forEach(([list, re, msg]) => {
    ((fieldOf(form, list) as string[] | undefined) ?? []).forEach((v, i) => {
      if (!blank(v) && !re.test(v.trim())) errors[`${list}.${i}`] = msg;
    });
  });
  mustVerify('GSTIN', 'gst.0');
  mustVerify('PAN', 't_pan');
  if (isIndividual(form.partnerType)) mustVerify('AADHAAR', 'cu_aadhaar');
  if (udyamApplies(form.cu_msme)) mustVerify('UDYAM', 'cu_udyam');
  mustVerify('BANK', 'b_account'); // bank details are optional, but an account number entered has to be verified
  return errors;
}
