import type { MasterItem } from '../../types/customer.ts';

/*
 * Fixed lists for the sanction form, until SAP serves them.
 * Calculation methods are SAP's own domain SZBMETH (the list R002 builds its drop-down from). R002 defaults to act/365.
 * Frequencies are the ones R002 accepts for a debenture coupon (it reads the word, so the word is the value).
 */
export const INTEREST_CALC_METHODS: MasterItem[] = [
  { code: '3', desc: 'act/365' },
  { code: '2', desc: 'act/360' },
  { code: '4', desc: 'act/366' },
  { code: 'E', desc: 'act/364' },
  { code: 'R', desc: 'act/365.25' },
  { code: 'M', desc: 'act/365P' },
  { code: 'N', desc: 'act/365L' },
  { code: 'S', desc: 'act/365Y' },
  { code: 'D', desc: '365/360' },
  { code: 'C', desc: '365/365' },
  { code: '1', desc: '360E/360' },
  { code: 'B', desc: '360E/365' },
  { code: 'L', desc: '360/360 (German)' },
  { code: 'F', desc: '360/360 (ISDA)' },
  { code: 'H', desc: '360/365 (ISDA)' },
  { code: '7', desc: '360/360' },
  { code: '5', desc: 'act/actP (ICMA)' },
  { code: '6', desc: 'act/actY (ISDA)' },
  { code: 'G', desc: 'act/actE (AFB)' },
  { code: 'Q', desc: 'act/actEP (AFB)' },
  { code: 'A', desc: 'actW/252' },
  { code: 'I', desc: '360E/actY' },
  { code: '8', desc: '30,42E/360' },
  { code: '9', desc: '*365.25/360' },
  { code: 'P', desc: '1/1' },
  { code: 'J', desc: 'm+act/360' },
  { code: 'K', desc: 'm+30/360' },
  { code: 'T', desc: 'act/act[M]' },
  { code: 'U', desc: 'actW/actW[M]' },
];

export const INTEREST_FREQUENCIES: MasterItem[] = [
  { code: 'Monthly', desc: 'Monthly' },
  { code: 'Quarterly', desc: 'Quarterly' },
  { code: 'Half-yearly', desc: 'Half-yearly' },
  { code: 'Annual', desc: 'Annual' },
  { code: 'At maturity', desc: 'At maturity' },
];

/* Interest type: fixed or floating, until SAP serves the list. The word is the value, as for the frequencies. */
export const INTEREST_TYPES: MasterItem[] = [
  { code: 'Fixed', desc: 'Fixed' },
  { code: 'Floating', desc: 'Floating' },
];
