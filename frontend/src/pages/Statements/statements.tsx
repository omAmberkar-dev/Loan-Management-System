import { ScrollText } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface StatementsRow {
  drawdown_id: string;
  customer: string;
  period: string;
  closing_balance: number;
}

const COLUMNS: TableColumn<StatementsRow>[] = [
  { key: 'drawdown_id', label: 'Drawdown ID' },
  { key: 'customer', label: 'Customer' },
  { key: 'period', label: 'Period' },
  { key: 'closing_balance', label: 'Closing balance', numeric: true },
];

export default function Statements() {
  return (
    <ListScreen<StatementsRow>
      icon={ScrollText}
      breadcrumb={['Reports', 'Statements']}
      title="Loan account statements"
      description="The running statement of a drawdown. Read-only."
      columns={COLUMNS}
      rowKey="drawdown_id"
    />
  );
}
