/* What a table layout holds, shared by the table and its Change Layout dialog. Layouts last while the page is open:
   saving them needs an SAP table, per the data-store rule. */

export type Unit = 'actual' | 'thousands' | 'lakhs' | 'crores';
export const UNITS: { id: Unit; label: string; divisor: number }[] = [
  { id: 'actual', label: 'Actual', divisor: 1 },
  { id: 'thousands', label: 'Thousands', divisor: 1e3 },
  { id: 'lakhs', label: 'Lakhs', divisor: 1e5 },
  { id: 'crores', label: 'Crores', divisor: 1e7 },
];
export const divisorOf = (u: Unit) => UNITS.find((x) => x.id === u)?.divisor ?? 1;

export type Density = 'compact' | 'comfortable';

export interface SortRule {
  key: string;
  desc: boolean;
}

export const MAX_SORT = 5;
export const MAX_SUBTOTALS = 3;

export interface LayoutState {
  columns: string[]; // the columns on screen, in order
  headers: Record<string, string>; // custom headings by column key
  sort: SortRule[]; // up to MAX_SORT rules, first is the main one
  groupBy: string[]; // up to MAX_SUBTOTALS fields
  unit: Unit;
  density: Density;
  subtotalsOnly: boolean; // hide the detail rows under the subtotals
}

export interface SavedLayout {
  name: string;
  layout: LayoutState;
}

export const baseLayout = (columns: string[]): LayoutState => ({
  columns,
  headers: {},
  sort: [],
  groupBy: [],
  unit: 'actual',
  density: 'compact',
  subtotalsOnly: false,
});
