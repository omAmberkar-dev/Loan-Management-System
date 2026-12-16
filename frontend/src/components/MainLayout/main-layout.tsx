import { useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { getUser } from '../../utils/session';
import SideBar from '../SideBar';
import TopBar from '../TopBar';

/* The signed-in frame: top bar on top, sidebar on the left, page on the grey canvas. Sends visitors who are not signed in to /login. */
export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!getUser()) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-full">
      <TopBar onMenuClick={() => setSidebarOpen((o) => !o)} />
      <SideBar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="p-5 lg:ml-[var(--spacing-sidebar)]">
        <Outlet />
      </main>
    </div>
  );
}
