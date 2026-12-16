import { PiggyBank } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface PrepaymentsRow {
  prepay_id: string;
  drawdown_id: string;
  amount: number;
  date: string;
  status: string;
}

const COLUMNS: TableColumn<PrepaymentsRow>[] = [
  { key: 'prepay_id', label: 'Prepayment ID' },
  { key: 'drawdown_id', label: 'Drawdown ID' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'date', label: 'Date' },
  { key: 'status', label: 'Status' },
];

export default function Prepayments() {
  return (
    <ListScreen<PrepaymentsRow>
      icon={PiggyBank}
      breadcrumb={['Servicing', 'Prepayments']}
      title="Prepayments"
      description="Early repayments against a drawdown."
      columns={COLUMNS}
      rowKey="prepay_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New prepayment</Button>}
    />
  );
}
