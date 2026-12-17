import { ReceiptText } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface InvoicesRow {
  invoice_no: string;
  company_code: string;
  customer_no: string;
  customer_name: string;
  sanction_no: string;
  drawdown_no: string;
  flow_type: string;
  kind: string;
  due_date: string;
  amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  fi_document: string;
  status: string;
}

const COLUMNS: TableColumn<InvoicesRow>[] = [
  { key: 'company_code', label: 'Company Code' },
  { key: 'customer_no', label: 'Customer No' },
  { key: 'customer_name', label: 'Customer Name' },
  { key: 'sanction_no', label: 'Sanction No' },
  { key: 'drawdown_no', label: 'Drawdown No' },
  { key: 'flow_type', label: 'Flow Type' },
  { key: 'kind', label: 'Dues / Fees' },
  { key: 'due_date', label: 'Due Date' },
  { key: 'amount', label: 'Due Amt', numeric: true },
  { key: 'cgst', label: 'CGST', numeric: true },
  { key: 'sgst', label: 'SGST', numeric: true },
  { key: 'igst', label: 'IGST', numeric: true },
  { key: 'invoice_no', label: 'Invoice No' },
  { key: 'fi_document', label: 'FI Document' },
  { key: 'status', label: 'Status' },
];

export default function Invoices() {
  return (
    <ListScreen<InvoicesRow>
      icon={ReceiptText}
      breadcrumb={['Servicing', 'Invoicing']}
      title="Invoicing"
      description="Invoice report · Dues and fees to be invoiced, and the ones invoiced. Read-only."
      columns={COLUMNS}
      rowKey="invoice_no"
      kpis={[
        { label: 'To be invoiced', caption: 'Dues and fees not yet invoiced', tone: 'primary' },
        { label: 'Invoiced', caption: 'Invoice raised in SAP', tone: 'success' },
        { label: 'Due amount (₹)', caption: 'Across the selection' },
        { label: 'GST (₹)', caption: 'CGST, SGST and IGST' },
      ]}
      criteria={[
        { label: 'Customer', kind: 'select' },
        { label: 'Sanction', kind: 'select' },
        { label: 'Disbursement', kind: 'select' },
        { label: 'Due date up to', kind: 'date' },
      ]}
      tabs={[{ id: 'tobe', label: 'To Be Invoiced' }, { id: 'invoiced', label: 'Invoiced' }]}
      tabFilter={(r, tab) => (tab === 'invoiced' ? Boolean(r.invoice_no) : !r.invoice_no)}
      searchLabel="Search invoices…"
    />
  );
}
