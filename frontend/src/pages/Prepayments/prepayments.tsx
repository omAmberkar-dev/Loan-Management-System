import { PiggyBank } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface PrepaymentsRow {
  prepay_id: string;
  company_code: string;
  facility_no: string;
  customer_no: string;
  customer_name: string;
  receipt_no: string;
  amount: number;
  date: string;
  status: string;
}

const COLUMNS: TableColumn<PrepaymentsRow>[] = [
  { key: 'company_code', label: 'Co. Code' },
  { key: 'facility_no', label: 'Facility No.' },
  { key: 'customer_no', label: 'Customer No.' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'receipt_no', label: 'Receipt No.' },
  { key: 'amount', label: 'Prepayment (₹)', numeric: true },
  { key: 'date', label: 'Prepayment Date' },
  { key: 'status', label: 'Status' },
];

export default function Prepayments() {
  return (
    <ListScreen<PrepaymentsRow>
      icon={PiggyBank}
      breadcrumb={['Servicing', 'Prepayment']}
      title="Prepayment"
      description="Receipts with an unapplied balance, used to prepay outstanding principal."
      columns={COLUMNS}
      rowKey="prepay_id"
      kpis={[
        { label: 'Pending approval', caption: 'Waiting for a checker', tone: 'primary' },
        { label: 'Approved', caption: 'Applied in SAP', tone: 'success' },
        { label: 'Prepaid (₹)', caption: 'Principal prepaid' },
      ]}
      criteria={[
        { label: 'Customer', kind: 'select' },
        { label: 'Sanction', kind: 'select' },
        { label: 'Disbursement', kind: 'select' },
        { label: 'Prepayment date', kind: 'date' },
      ]}
      tabs={[{ id: 'outstanding', label: 'Outstanding Requests' }, { id: 'shortfall', label: 'Limit Shortfall' }]}
      actions={<Button disabled title="Available once this screen is connected to SAP">New prepayment</Button>}
      searchLabel="Search prepayments…"
    />
  );
}
