import { Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireGrant } from '../auth/RequireAuth';
import MainLayout from '../components/MainLayout';
import Approvals from '../pages/Approvals';
import Charges from '../pages/Charges';
import Customers from '../pages/Customers';
import Dashboard from '../pages/Dashboard';
import Drawdowns from '../pages/Drawdowns';
import Invoices from '../pages/Invoices';
import Login from '../pages/Login';
import NotFound from '../pages/NotFound';
import Prepayments from '../pages/Prepayments';
import Profile from '../pages/Profile';
import Rates from '../pages/Rates';
import Receipts from '../pages/Receipts';
import Reports from '../pages/Reports';
import Sanctions from '../pages/Sanctions';
import Statements from '../pages/Statements';
import UiKit from '../pages/UiKit';
import Users from '../pages/Users';
import UrlSettings from '../pages/UrlSettings';

// Add new pages here: one <Route> per screen, inside the signed-in layout.
// Pages that need no sign-in, such as /login, sit outside it. A page that needs one grant is wrapped in RequireGrant.
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route
            path="/customers"
            element={
              <RequireGrant area="customer" action="view">
                <Customers />
              </RequireGrant>
            }
          />
          <Route path="/sanctions" element={<Sanctions />} />
          <Route path="/drawdowns" element={<Drawdowns />} />
          <Route path="/approvals" element={<Approvals />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/receipts" element={<Receipts />} />
          <Route path="/charges" element={<Charges />} />
          <Route path="/prepayments" element={<Prepayments />} />
          <Route path="/statements" element={<Statements />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/rates" element={<Rates />} />
          <Route
            path="/admin/users"
            element={
              <RequireGrant area="users" action="manage">
                <Users />
              </RequireGrant>
            }
          />
          <Route
            path="/admin/urls"
            element={
              <RequireGrant area="users" action="manage">
                <UrlSettings />
              </RequireGrant>
            }
          />
          <Route path="/profile" element={<Profile />} />
          <Route path="/ui-kit" element={<UiKit />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
