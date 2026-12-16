import { FileCheck2 } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface SanctionsRow {
  sanction_id: string;
  customer: string;
  limit: number;
  valid_to: string;
  status: string;
}

const COLUMNS: TableColumn<SanctionsRow>[] = [
  { key: 'sanction_id', label: 'Sanction ID' },
  { key: 'customer', label: 'Customer' },
  { key: 'limit', label: 'Sanctioned limit', numeric: true },
  { key: 'valid_to', label: 'Valid to' },
  { key: 'status', label: 'Status' },
];

export default function Sanctions() {
  return (
    <ListScreen<SanctionsRow>
      icon={FileCheck2}
      breadcrumb={['Lending', 'Sanctions']}
      title="Sanctions"
      description="Limits sanctioned to a customer. Each sanction is drawn down in one or more drawdowns."
      columns={COLUMNS}
      rowKey="sanction_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New sanction</Button>}
    />
  );
}
