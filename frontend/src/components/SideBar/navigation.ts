import type { LucideIcon } from 'lucide-react';
import {
  BadgePercent,
  BarChart3,
  ClipboardCheck,
  FileCheck2,
  HandCoins,
  LayoutDashboard,
  LayoutGrid,
  PiggyBank,
  ReceiptText,
  ScrollText,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

/*
 * Sidebar sections and their pages. Add a page here and a route in
 * routes/AppRoutes.tsx. `path` must match the route.
 * The sections follow the stage flow in .docs/specs/ARCHITECTURE.md.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Dashboard',
    items: [{ label: 'Overview', path: '/', icon: LayoutDashboard, description: 'Lending operations at a glance' }],
  },
  {
    label: 'Lending',
    items: [
      { label: 'Customers', path: '/customers', icon: Users, description: 'Customer master and KYC' },
      { label: 'Sanctions', path: '/sanctions', icon: FileCheck2, description: 'Limits sanctioned to customers' },
      { label: 'Drawdowns', path: '/drawdowns', icon: HandCoins, description: 'Disbursements against a sanction' },
      { label: 'Approvals', path: '/approvals', icon: ClipboardCheck, description: 'Items waiting for a checker' },
    ],
  },
  {
    label: 'Servicing',
    items: [
      { label: 'Invoices', path: '/invoices', icon: ReceiptText, description: 'Dues that have been invoiced' },
      { label: 'Receipts', path: '/receipts', icon: WalletCards, description: 'Money received from customers' },
      { label: 'Charges', path: '/charges', icon: BadgePercent, description: 'Fees and penal interest' },
      { label: 'Prepayments', path: '/prepayments', icon: PiggyBank, description: 'Early repayments' },
    ],
  },
  {
    label: 'Reports',
    items: [
      { label: 'Statements', path: '/statements', icon: ScrollText, description: 'Loan account statements' },
      { label: 'Reports', path: '/reports', icon: BarChart3, description: 'Days past due, exposure, rate' },
      { label: 'Interest rates', path: '/rates', icon: TrendingUp, description: 'Rate change history' },
    ],
  },
  {
    label: 'Reference',
    items: [{ label: 'UI kit', path: '/ui-kit', icon: LayoutGrid, description: 'Building blocks for new screens' }],
  },
];
