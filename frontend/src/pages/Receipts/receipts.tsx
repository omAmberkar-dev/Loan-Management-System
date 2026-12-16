import { WalletCards } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface ReceiptsRow {
  receipt_id: string;
  customer: string;
  amount: number;
  received_on: string;
  status: string;
}

const COLUMNS: TableColumn<ReceiptsRow>[] = [
  { key: 'receipt_id', label: 'Receipt ID' },
  { key: 'customer', label: 'Customer' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'received_on', label: 'Received on' },
  { key: 'status', label: 'Status' },
];

export default function Receipts() {
  return (
    <ListScreen<ReceiptsRow>
      icon={WalletCards}
      breadcrumb={['Servicing', 'Receipts']}
      title="Receipts"
      description="Money received from a customer. A receipt is tied to a sanction and drawdown only when it is allocated."
      columns={COLUMNS}
      rowKey="receipt_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New receipt</Button>}
    />
  );
}
