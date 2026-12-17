/*
 * The sanction form's own limits, as the Loans Against Securities form has them (the date and fee rules it shares with the
 * drawdown form are in utils/termRules.ts): penal charges 0 to 50 % and open at 18 %, additional interest 0 to 50 %.
 */
export const DEFAULT_PENAL_INTEREST = '18';
export const MAX_PENAL_INTEREST = 50;
export const MAX_ADDITIONAL_INTEREST = 50;
