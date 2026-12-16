import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';

/* The signed-in frame: navbar on top, sidebar on the left, page on the grey canvas. Signed-out visitors are sent to /login by RequireAuth in the routes. */
export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
