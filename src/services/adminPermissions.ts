import { AdminPermission, PlatformSettings, User } from '@/types';

export const MAIN_ADMIN_EMAIL = 'anilkumarnarasapalle@gmail.com';

export const ALL_ADMIN_PERMISSIONS: Array<{
  key: AdminPermission;
  label: string;
  description: string;
}> = [
  {
    key: 'view_overview',
    label: 'Analytics & KPIs Overview',
    description: 'View platform revenue charts, order metrics, and demand insights',
  },
  {
    key: 'manage_orders',
    label: 'Orders Monitor & Status Control',
    description: 'Inspect orders, update delivery statuses, and manage cancellations',
  },
  {
    key: 'manage_payments',
    label: 'Payments & Settlements Ledger',
    description: 'View transactions, advance settlements, refunds & export CSV reports',
  },
  {
    key: 'manage_shops',
    label: 'Shops Management',
    description: 'Pause/resume shop orders, toggle verified/featured badges, suspend shops',
  },
  {
    key: 'manage_users',
    label: 'Users Directory & Moderation',
    description: 'Edit customer/vendor details, block/suspend or reactivate accounts',
  },
  {
    key: 'manage_catalog',
    label: 'Catalog, Coupons & Banners',
    description: 'Manage categories, moderate/feature products, banners & promo coupons',
  },
  {
    key: 'manage_disputes',
    label: 'Disputes & Complaints Resolution',
    description: 'Investigate complaints, issue resolution notes & adjust deposit refunds',
  },
  {
    key: 'manage_feedbacks',
    label: 'Platform Feedbacks & Replies',
    description: 'Read customer feedback ratings and publish official admin replies',
  },
  {
    key: 'manage_audit',
    label: 'Audit Logs & Cloud Database',
    description: 'Inspect security logs and trigger Cloud Firestore push/pull sync',
  },
  {
    key: 'manage_settings',
    label: 'Platform Settings',
    description: 'Configure maintenance mode, fee percentages, and support contact settings',
  },
];

export const PERMISSION_PRESETS: Array<{
  name: string;
  title: string;
  permissions: AdminPermission[];
}> = [
  {
    name: 'Operations Lead',
    title: 'Operations Sub-Admin',
    permissions: ['view_overview', 'manage_orders', 'manage_shops', 'manage_disputes'],
  },
  {
    name: 'Finance & Catalog',
    title: 'Finance & Catalog Sub-Admin',
    permissions: ['view_overview', 'manage_payments', 'manage_catalog'],
  },
  {
    name: 'Trust & Support',
    title: 'Trust & Support Sub-Admin',
    permissions: ['view_overview', 'manage_users', 'manage_disputes', 'manage_feedbacks'],
  },
  {
    name: 'Full Manager (All Except Sub-Admins)',
    title: 'Senior Sub-Admin',
    permissions: ALL_ADMIN_PERMISSIONS.map((p) => p.key),
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: 'Karya Nirvahak',
  supportEmail: 'anilkumarnarasapalle@gmail.com',
  supportPhone: '+91 98480 99999',
  maintenanceMode: false,
  maintenanceMessage:
    'Scheduled platform upgrade in progress. Bookings will resume shortly.',
  announcementText: '',
  serviceFeePercent: 3,
  taxPercent: 5,
  advancePercent: 40,
  codHandlingFee: 50,
  allowCustomerRegistration: true,
  allowVendorRegistration: true,
  autoVerifyNewShops: false,
};

export function isMainAdminUser(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      user.role === 'admin' &&
      user.email.toLowerCase() === MAIN_ADMIN_EMAIL
  );
}

export function isAnyAdminUser(user: User | null | undefined): boolean {
  if (!user || user.status === 'suspended') return false;
  if (isMainAdminUser(user)) return true;
  return Boolean(user.role === 'admin' && user.isSubAdmin);
}

export function hasAdminPermission(
  user: User | null | undefined,
  permission: AdminPermission
): boolean {
  if (!user || user.status === 'suspended') return false;
  if (isMainAdminUser(user)) return true;
  if (user.role !== 'admin' || !user.isSubAdmin) return false;
  const perms = Array.isArray(user.adminPermissions) ? user.adminPermissions : [];
  return perms.includes(permission);
}
