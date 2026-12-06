const HOMES = {
  user: '/orders',
  courier: '/courier',
  admin: '/admin',
}

export function homeFor(role) {
  return HOMES[role] ?? '/orders'
}

export const NAV_LINKS = {
  user: [
    { to: '/orders', label: 'My orders', end: true },
    { to: '/orders/new', label: 'New order' },
  ],
  courier: [{ to: '/courier', label: 'Assigned orders', end: true }],
  admin: [
    { to: '/admin', label: 'Manage orders', short: 'Orders', end: true },
    { to: '/admin/assignments', label: 'Courier assignments', short: 'Couriers' },
  ],
}
