import { LayoutDashboard } from 'lucide-react';

/*
 * Sidebar sections and their pages. Add a page here and a route in
 * routes/AppRoutes.jsx. `path` must match the route.
 */
export const NAV_SECTIONS = [
  {
    label: 'Dashboard',
    items: [{ label: 'Overview', path: '/', icon: LayoutDashboard, description: 'Lending operations at a glance' }],
  },
];
