import { ReceiptText } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface InvoicesRow {
  invoice_id: string;
  drawdown_id: string;
  due_date: string;
  amount: number;
  status: string;
}

const COLUMNS: TableColumn<InvoicesRow>[] = [
  { key: 'invoice_id', label: 'Invoice ID' },
  { key: 'drawdown_id', label: 'Drawdown ID' },
  { key: 'due_date', label: 'Due date' },
  { key: 'amount', label: 'Amount', numeric: true },
  { key: 'status', label: 'Status' },
];

export default function Invoices() {
  return (
    <ListScreen<InvoicesRow>
      icon={ReceiptText}
      breadcrumb={['Servicing', 'Invoices']}
      title="Invoices"
      description="Dues that have been invoiced. Read-only."
      columns={COLUMNS}
      rowKey="invoice_id"
    />
  );
}
