import { WalletCards } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface ReceiptsRow {
  receipt_id: string;
  company_code: string;
  customer: string;
  sanction_no: string;
  disbursement_no: string;
  purpose: string;
  utr_no: string;
  utr_type: string;
  received_on: string;
  amount: number;
  maker: string;
  status: string;
}

const COLUMNS: TableColumn<ReceiptsRow>[] = [
  { key: 'receipt_id', label: 'Receipt' },
  { key: 'company_code', label: 'Company Code' },
  { key: 'customer', label: 'Customer' },
  { key: 'sanction_no', label: 'Sanction' },
  { key: 'disbursement_no', label: 'Disbursement' },
  { key: 'purpose', label: 'Purpose of Collection' },
  { key: 'utr_no', label: 'UTR No.' },
  { key: 'utr_type', label: 'UTR Type' },
  { key: 'received_on', label: 'Receipt Date' },
  { key: 'amount', label: 'Receipt Amount (₹)', numeric: true },
  { key: 'maker', label: 'Maker' },
  { key: 'status', label: 'Status' },
];

export default function Receipts() {
  return (
    <ListScreen<ReceiptsRow>
      icon={WalletCards}
      breadcrumb={['Servicing', 'Collections']}
      title="Collections"
      description="Receipt creation and approval · A receipt is tied to a sanction and drawdown only when it is allocated."
      columns={COLUMNS}
      rowKey="receipt_id"
      kpis={[
        { label: 'Pending approval', caption: 'Waiting for a checker', tone: 'primary' },
        { label: 'Approved', caption: 'Approved in SAP', tone: 'success' },
        { label: 'Rejected', caption: 'Rejected in SAP', tone: 'error' },
        { label: 'Receipts (₹)', caption: 'Total received' },
      ]}
      tabs={[{ id: 'all', label: 'All' }, { id: 'approved', label: 'Approved' }, { id: 'pending', label: 'Pending' }, { id: 'rejected', label: 'Rejected' }]}
      tabFilter={(r, tab) => tab === 'all' || r.status.toLowerCase() === tab}
      actions={<Button disabled title="Available once this screen is connected to SAP">New receipt</Button>}
      searchLabel="Search all receipts…"
    />
  );
}
