import { Route, Routes } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout.jsx';
import { RequireAuth, RequireGrant } from '../auth/RequireAuth.jsx';
import CustomersPage from '../pages/CustomersPage.jsx';
import HomePage from '../pages/HomePage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import UsersPage from '../pages/UsersPage.jsx';

// Add new pages here: one <Route> per screen, inside the signed-in layout.
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/customers"
            element={
              <RequireGrant area="customer" action="view">
                <CustomersPage />
              </RequireGrant>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireGrant area="users" action="manage">
                <UsersPage />
              </RequireGrant>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
