/* A fee/charge row of the form: a flow type, an amount and a date. Shared by the sanction and drawdown forms. */
export type FeeRow = { key: number; flowType: string; basis: 'flat' | 'percent'; rate: string; amount: string; date: string };
let feeSeq = 0;
export const newFeeRow = (): FeeRow => ({ key: ++feeSeq, flowType: '', basis: 'flat', rate: '', amount: '', date: '' });
