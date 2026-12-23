/** Admin roles and module permissions. The owner has full access. */
export const ADMIN_ROLES = {
  owner: {
    label: 'Super Admin / Owner',
    permissions: ['*']
  },
  inventory_manager: {
    label: 'Inventory Manager',
    permissions: ['dashboard', 'products', 'inventory', 'prices', 'reports']
  },
  order_manager: {
    label: 'Order Manager',
    permissions: ['dashboard', 'orders', 'invoices', 'reports']
  },
  delivery_manager: {
    label: 'Delivery Manager',
    permissions: ['dashboard', 'orders:view', 'deliveries']
  }
};

export const ADMIN_ROLE_KEYS = Object.keys(ADMIN_ROLES);

export function permissionsFor(adminRole) {
  return ADMIN_ROLES[adminRole]?.permissions ?? [];
}

export function hasPermission(adminRole, permission) {
  const permissions = permissionsFor(adminRole);
  return permissions.includes('*') || permissions.includes(permission);
}

export function roleLabel(adminRole) {
  return ADMIN_ROLES[adminRole]?.label ?? 'Staff';
}
