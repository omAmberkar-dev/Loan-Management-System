import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCustomer } from '../src/utils/customerValidation.js';
import { emptyForm } from '../src/services/customerMapper.js';
import { validForm } from './helpers.js';

test('a complete form is valid', () => assert.deepEqual(validateCustomer(validForm()), {}));

test('an empty form flags every mandatory field including GST', () => {
  const errors = validateCustomer(emptyForm());
  for (const k of ['partnerType', 'clientName1', 'p_address1', 't_pan', 'o_coiDate', 'gst.0', 's_address1']) assert.ok(errors[k], k);
});

test('format rules: PAN, mobile, postal code, email, GSTIN', () => {
  const e = validateCustomer(validForm({ t_pan: 'ABC', c_mobile1: '1234567890', p_postalCode: '012345', c_email1: 'nope', gstRows: [{ gstNo: 'BAD' }] }));
  assert.match(e.t_pan, /PAN/);
  assert.match(e.c_mobile1, /10-digit/i);
  assert.match(e.p_postalCode, /6-digit/);
  assert.match(e.c_email1, /email/i);
  assert.match(e['gst.0'], /GSTIN/);
});

test('CIN and company registration are required only for private and public limited', () => {
  assert.ok(validateCustomer(validForm({ o_legal: '01', o_cin: '', o_regNo: '' })).o_cin);
  assert.deepEqual(validateCustomer(validForm({ o_legal: '04', o_cin: '', o_regNo: '', cu_msme: 'Registered', cu_udyam: 'UDYAM-MH-01-0000001' })), {});
});

test('secondary address is required only when it is not the same as primary', () => {
  assert.ok(validateCustomer(validForm({ s_same: false })).s_address1);
  assert.equal(validateCustomer(validForm({ s_same: true })).s_address1, undefined);
});

test('additional phones and emails are checked when filled', () => {
  const e = validateCustomer(validForm({ c_phones: ['123'], cp_emails: ['x'] }));
  assert.ok(e['c_phones.0']);
  assert.ok(e['cp_emails.0']);
});

test('portal rule: MSME status decides CIN or Udyam, CIN must be 21 characters', () => {
  assert.ok(validateCustomer(validForm({ cu_msme: 'Registered', o_legal: '04', o_cin: '', cu_udyam: '' })).cu_udyam);
  assert.ok(validateCustomer(validForm({ cu_msme: 'Not applicable', o_legal: '04', o_cin: '' })).o_cin);
  assert.match(validateCustomer(validForm({ o_cin: 'SHORT' })).o_cin, /21/);
});

test('customer type decides Aadhaar (individual) or year of establishment (organization)', () => {
  const ind = validateCustomer(validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '1234 5678 9012' }));
  assert.match(ind.cu_aadhaar, /12-digit/);
  assert.ok(validateCustomer(validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '' })).cu_aadhaar);
  assert.ok(validateCustomer(validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '2345 6789 0123', cu_dob: '2020-01-01' })).cu_dob);
  assert.ok(validateCustomer(validForm({ cu_year: '' })).cu_year);
  assert.match(validateCustomer(validForm({ cu_year: '1700' })).cu_year, /year/i);
});

test('bank details are optional but checked when filled', () => {
  assert.deepEqual(validateCustomer(validForm({ b_account: '', b_ifsc: '' })), {});
  const e = validateCustomer(validForm({ b_account: '12ab', b_ifsc: 'BAD' }));
  assert.match(e.b_account, /6.17/);
  assert.match(e.b_ifsc, /IFSC/);
  assert.deepEqual(validateCustomer(validForm({ b_account: '123456789012', b_ifsc: 'hdfc0001234' })), {});
});

test('key individuals are required for companies, trusts, partnerships and HUF', () => {
  assert.match(validateCustomer(validForm({ people: [] })).people, /Director/);
  assert.ok(validateCustomer(validForm({ people: [{ ...validForm().people[0], pan: '', city: '' }] }))['people.0.pan']);
  assert.equal(validateCustomer(validForm({ o_legal: '04', cu_msme: 'Registered', cu_udyam: 'U1', people: [] })).people, undefined);
});

test('phone number follows the country code rule', () => {
  assert.equal(validateCustomer(validForm({ c_phoneCode: '+44', c_mobile1: '2071234567' })).c_mobile1, undefined);
  assert.ok(validateCustomer(validForm({ c_phoneCode: '+91', c_mobile1: '2071234567' })).c_mobile1);
});

import { isVerified, keyOf } from '../src/utils/verificationKeys.js';

const ALL = ['GSTIN', 'AADHAAR', 'UDYAM', 'BANK'];

test('a set-up TPI check must be verified to continue; one not set up does not block', () => {
  assert.equal(validateCustomer(validForm())['gst.0'], undefined);
  assert.match(validateCustomer(validForm(), { services: ALL })['gst.0'], /GSTIN has to be verified/);
  const form = validForm();
  const ok = { ...form, verified: { GSTIN: keyOf('GSTIN', form) } };
  assert.equal(validateCustomer(ok, { services: ALL })['gst.0'], undefined);
});

test('a verification is void once the number is edited', () => {
  const form = validForm();
  const verified = { ...form, verified: { GSTIN: keyOf('GSTIN', form) } };
  assert.ok(isVerified('GSTIN', verified));
  assert.ok(!isVerified('GSTIN', { ...verified, gstRows: [{ gstNo: '27ABCDE1234F1Z6' }] }));
});

test('Aadhaar is checked for individuals and Udyam when MSME is Registered; a bad format wins over "verify"', () => {
  const ind = validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '2345 6789 0123' });
  assert.match(validateCustomer(ind, { services: ['AADHAAR'] }).cu_aadhaar, /Aadhaar number has to be verified/);
  assert.equal(validateCustomer({ ...ind, verified: { AADHAAR: keyOf('AADHAAR', ind) } }, { services: ['AADHAAR'] }).cu_aadhaar, undefined);
  const msme = validForm({ o_legal: '04', cu_msme: 'Registered', cu_udyam: 'UDYAM-MH-12-1234567' });
  assert.match(validateCustomer(msme, { services: ['UDYAM'] }).cu_udyam, /Udyam registration number has to be verified/);
  assert.match(validateCustomer(validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '1234' }), { services: ['AADHAAR'] }).cu_aadhaar, /12-digit/);
});

test('the bank verification is tied to the account, IFSC and holder together', () => {
  const form = validForm({ b_account: '123456789012', b_ifsc: 'HDFC0001234', b_holder: 'Test Foods' });
  const v = { ...form, verified: { BANK: keyOf('BANK', form) } };
  assert.ok(isVerified('BANK', v));
  assert.ok(!isVerified('BANK', { ...v, b_ifsc: 'ICIC0001234' }));
  assert.ok(!isVerified('BANK', { ...v, b_holder: 'Someone Else' }));
});

test('the Aadhaar verification is void once the date of birth changes (the server compared the two)', () => {
  const form = validForm({ partnerType: '1', o_legal: '04', cu_aadhaar: '2345 6789 0123', cu_dob: '1990-03-15' });
  const v = { ...form, verified: { AADHAAR: keyOf('AADHAAR', form) } };
  assert.ok(isVerified('AADHAAR', v));
  assert.ok(!isVerified('AADHAAR', { ...v, cu_dob: '1991-03-15' }));
});

test('every field-level check must pass to continue: PAN, and a bank account once one is entered', () => {
  const ALL5 = ['GSTIN', 'PAN', 'AADHAAR', 'UDYAM', 'BANK'];
  const form = validForm({ b_account: '123456789012', b_ifsc: 'HDFC0001234', b_holder: 'Test Foods' });
  const e = validateCustomer(form, { services: ALL5 });
  assert.match(e.t_pan, /PAN has to be verified/);
  assert.match(e.b_account, /bank account number has to be verified/);
  const ok = { ...form, verified: { GSTIN: keyOf('GSTIN', form), PAN: keyOf('PAN', form), BANK: keyOf('BANK', form) } };
  assert.deepEqual(validateCustomer(ok, { services: ALL5 }), {});
  // no account entered: the optional bank section does not block
  assert.equal(validateCustomer(validForm(), { services: ALL5 }).b_account, undefined);
});
