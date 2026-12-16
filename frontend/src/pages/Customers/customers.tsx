import { Users } from 'lucide-react';
import Button from '../../components/Button';
import ListScreen from '../../components/ListScreen';
import type { TableColumn } from '../../components/Table';

// Draft row shape for this list. Replace it with the backend's response model once the SAP service exists.
interface CustomersRow {
  customer_id: string;
  name: string;
  partner: string;
  type: string;
  status: string;
}

const COLUMNS: TableColumn<CustomersRow>[] = [
  { key: 'customer_id', label: 'Customer ID' },
  { key: 'name', label: 'Name' },
  { key: 'partner', label: 'SAP partner' },
  { key: 'type', label: 'Type' },
  { key: 'status', label: 'Status' },
];

export default function Customers() {
  return (
    <ListScreen<CustomersRow>
      icon={Users}
      breadcrumb={['Lending', 'Customers']}
      title="Customers"
      description="Customer master and KYC. A customer is created here before any sanction."
      columns={COLUMNS}
      rowKey="customer_id"
      actions={<Button disabled title="Available once this screen is connected to SAP">New customer</Button>}
    />
  );
}
