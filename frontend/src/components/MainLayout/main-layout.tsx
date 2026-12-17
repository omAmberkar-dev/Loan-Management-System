import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import SideBar from '../SideBar';
import TopBar from '../TopBar';

/* The signed-in frame: top bar on top, sidebar on the left, page on the grey canvas. Signed-out visitors are sent to /login by RequireAuth in the routes. */
export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-full">
      <TopBar onMenuClick={() => setSidebarOpen((o) => !o)} />
      <div className="lg:flex">
        <SideBar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="min-w-0 flex-1 p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
