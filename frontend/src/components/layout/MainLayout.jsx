import { useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getUser } from '../../utils/session.js';
import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';

/* The signed-in frame: navbar on top, sidebar on the left, page on the grey canvas. Sends visitors who are not signed in to /login. */
export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!getUser()) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-full">
      <Navbar onMenuClick={() => setSidebarOpen((o) => !o)} />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="p-5 lg:ml-[var(--spacing-sidebar)]">
        <Outlet />
      </main>
    </div>
  );
}
