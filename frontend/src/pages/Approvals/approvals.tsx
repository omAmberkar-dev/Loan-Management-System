import { ClipboardCheck } from 'lucide-react';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface ApprovalsRow {
  object: string;
  reference: string;
  customer: string;
  submitted_by: string;
  submitted_on: string;
  status: string;
}

const COLUMNS: TableColumn<ApprovalsRow>[] = [
  { key: 'object', label: 'Object' },
  { key: 'reference', label: 'Reference' },
  { key: 'customer', label: 'Customer' },
  { key: 'submitted_by', label: 'Maker' },
  { key: 'submitted_on', label: 'Submitted on' },
  { key: 'status', label: 'Status' },
];

export default function Approvals() {
  return (
    <ListScreen<ApprovalsRow>
      icon={ClipboardCheck}
      breadcrumb={['Lending', 'Approvals']}
      title="Approvals"
      description="Items waiting for a checker: sanctions, drawdowns and receipts. A checker cannot approve what they made."
      columns={COLUMNS}
      rowKey="reference"
      kpis={[
        { label: 'Pending approval', caption: 'Waiting for a checker', tone: 'primary' },
        { label: 'Approved', caption: 'Approved in SAP', tone: 'success' },
        { label: 'Rejected', caption: 'Rejected in SAP', tone: 'error' },
      ]}
      tabs={[{ id: 'pending', label: 'Pending' }, { id: 'approved', label: 'Approved' }, { id: 'rejected', label: 'Rejected' }, { id: 'all', label: 'All' }]}
      tabFilter={(r, tab) => tab === 'all' || r.status.toLowerCase() === tab}
      searchLabel="Search approvals…"
    />
  );
}
