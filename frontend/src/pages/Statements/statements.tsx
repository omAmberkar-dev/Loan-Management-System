import { ScrollText } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface StatementsRow {
  drawdown_no: string;
  company_code: string;
  customer_no: string;
  customer_name: string;
  period: string;
  opening: number;
  debits: number;
  credits: number;
  closing_balance: number;
}

const COLUMNS: TableColumn<StatementsRow>[] = [
  { key: 'company_code', label: 'Co. Code' },
  { key: 'customer_no', label: 'Customer No.' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'drawdown_no', label: 'Drawdown No.' },
  { key: 'period', label: 'Period' },
  { key: 'opening', label: 'Opening (₹)', numeric: true },
  { key: 'debits', label: 'Debits (₹)', numeric: true },
  { key: 'credits', label: 'Credits (₹)', numeric: true },
  { key: 'closing_balance', label: 'Closing balance (₹)', numeric: true },
];

export default function Statements() {
  return (
    <ListScreen<StatementsRow>
      icon={ScrollText}
      breadcrumb={['Reports', 'Statements']}
      title="Loan account statements"
      description="The running statement of a drawdown · Read-only."
      columns={COLUMNS}
      rowKey="drawdown_no"
      kpis={[
        { label: 'Drawdowns', caption: 'With a statement' },
        { label: 'Debits (₹)', caption: 'In the period' },
        { label: 'Credits (₹)', caption: 'In the period' },
        { label: 'Closing balance (₹)', caption: 'Outstanding' },
      ]}
      criteria={[
        { label: 'Customer', kind: 'select' },
        { label: 'Drawdown', kind: 'select' },
        { label: 'From', kind: 'date' },
        { label: 'To', kind: 'date' },
      ]}
      searchLabel="Search statements…"
    />
  );
}
