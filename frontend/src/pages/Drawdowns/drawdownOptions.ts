import type { MasterItem } from '../../types';

/* A drawdown's terms, as the Loans Against Securities drawdown form offers them. The code is what SAP is sent. */
export const INTEREST_CATEGORIES: MasterItem[] = [
  { code: '1', desc: 'Fixed' },
  { code: '2', desc: 'Variable' },
];

export const CALC_METHODS: MasterItem[] = [
  { code: '3', desc: 'ACT/365' },
  { code: '4', desc: 'ACT/366' },
  { code: '6', desc: 'ACT/ACTY' },
];

/* Principal repayment type: Bullet, EMI, Repayment and Maturity (codes 02, 03, 01, 04). Maturity waits for its schedule structure. */
export const REPAYMENT_TYPES: MasterItem[] = [
  { code: '02', desc: 'Bullet' },
  { code: '03', desc: 'EMI' },
  { code: '01', desc: 'Repayment' },
  { code: '04', desc: 'Maturity' },
];
/* Only these repay principal in periods, so only they ask for a frequency. */
export const PERIODIC_REPAYMENT = ['01', '03'];

export const REPAYMENT_FREQUENCIES: MasterItem[] = [
  { code: '01', desc: 'Monthly' },
  { code: '02', desc: 'Quarterly' },
  { code: '03', desc: 'Semi-Annually' },
  { code: '04', desc: 'Annually' },
];

/* Every drawdown's interest is Monthly: shown fixed, not picked. */
export const INTEREST_FREQUENCY = 'Monthly';
