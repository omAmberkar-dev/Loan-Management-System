import { LayoutDashboard, LayoutGrid, ShieldCheck, Users } from 'lucide-react';

/*
 * Sidebar sections and their pages. Add a page here and a route in routes/AppRoutes.jsx.
 * `path` must match the route. `needs` is the grant ([area, action]) a user must hold to see the link.
 */
export const NAV_SECTIONS = [
  {
    label: 'Dashboard',
    items: [{ label: 'Overview', path: '/', icon: LayoutDashboard, description: 'Lending operations at a glance' }],
  },
  {
    label: 'Customer Onboarding',
    items: [
      { label: 'Customer Onboarding', path: '/customers', icon: Users, needs: ['customer', 'view'], description: 'Create and review customers' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Users & Roles', path: '/admin/users', icon: ShieldCheck, needs: ['users', 'manage'], description: 'Users, roles and grants' },
    ],
  },
  {
    label: 'Reference',
    items: [{ label: 'UI kit', path: '/ui-kit', icon: LayoutGrid, description: 'Building blocks for new screens' }],
  },
];
