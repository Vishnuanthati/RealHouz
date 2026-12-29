import {
  ADMIN_ROLE_LABELS,
  type AdminAccountDTO,
  type AdminPermission,
  type AdminRoleType,
  type AdminSectionId,
} from './admin-types';

const ALL_PERMISSIONS: AdminPermission[] = [
  'dashboard:view',
  'users:view',
  'users:manage',
  'users:sensitive',
  'sellers:view',
  'sellers:manage',
  'sellers:approve',
  'properties:view',
  'properties:manage',
  'properties:approve',
  'documents:view',
  'documents:verify',
  'documents:download',
  'studio:view',
  'studio:manage',
  'projects:view',
  'projects:manage',
  'construction:view',
  'construction:manage',
  'builders:view',
  'builders:manage',
  'materials:view',
  'materials:manage',
  'labour:view',
  'labour:manage',
  'visits:view',
  'visits:manage',
  'bookings:view',
  'bookings:manage',
  'bookings:refund',
  'ai:view',
  'ai:manage',
  'reviews:view',
  'reviews:moderate',
  'reports:view',
  'reports:export',
  'support:view',
  'support:manage',
  'notifications:view',
  'notifications:send',
  'cms:view',
  'cms:manage',
  'audit:view',
  'audit:export',
  'settings:view',
  'settings:manage',
  'admins:manage',
  'backups:manage',
  'fraud:manage',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRoleType, AdminPermission[]> = {
  super_admin: ALL_PERMISSIONS,
  verification_admin: [
    'dashboard:view',
    'sellers:view',
    'sellers:approve',
    'properties:view',
    'documents:view',
    'documents:verify',
    'documents:download',
    'notifications:view',
    'notifications:send',
    'fraud:manage',
    'audit:view',
  ],
  property_admin: [
    'dashboard:view',
    'sellers:view',
    'properties:view',
    'properties:manage',
    'properties:approve',
    'documents:view',
    'visits:view',
    'visits:manage',
    'reviews:view',
    'reports:view',
    'notifications:view',
    'notifications:send',
  ],
  construction_admin: [
    'dashboard:view',
    'studio:view',
    'studio:manage',
    'projects:view',
    'projects:manage',
    'construction:view',
    'construction:manage',
    'builders:view',
    'builders:manage',
    'materials:view',
    'materials:manage',
    'labour:view',
    'labour:manage',
    'ai:view',
    'reports:view',
    'notifications:view',
    'notifications:send',
  ],
  support_admin: [
    'dashboard:view',
    'users:view',
    'sellers:view',
    'properties:view',
    'projects:view',
    'visits:view',
    'visits:manage',
    'reviews:view',
    'reviews:moderate',
    'support:view',
    'support:manage',
    'notifications:view',
    'notifications:send',
  ],
  content_admin: [
    'dashboard:view',
    'properties:view',
    'cms:view',
    'cms:manage',
    'notifications:view',
    'notifications:send',
    'reviews:view',
  ],
  finance_admin: [
    'dashboard:view',
    'bookings:view',
    'bookings:manage',
    'bookings:refund',
    'projects:view',
    'reports:view',
    'reports:export',
    'audit:view',
  ],
};

export const SECTION_REQUIRED_PERMISSION: Record<AdminSectionId, AdminPermission> = {
  dashboard: 'dashboard:view',
  users: 'users:view',
  sellers: 'sellers:view',
  'seller-approvals': 'sellers:view',
  agents: 'sellers:approve',
  professionals: 'sellers:view',
  properties: 'properties:view',
  'property-approvals': 'properties:view',
  discounts: 'properties:view',
  documents: 'documents:view',
  studio: 'studio:view',
  projects: 'projects:view',
  construction: 'construction:view',
  builders: 'builders:view',
  materials: 'materials:view',
  labour: 'labour:view',
  visits: 'visits:view',
  bookings: 'bookings:view',
  ai: 'ai:view',
  reviews: 'reviews:view',
  reports: 'reports:view',
  support: 'support:view',
  notifications: 'notifications:view',
  cms: 'cms:view',
  'activity-logs': 'audit:view',
  settings: 'settings:view',
};

export function resolveAdminPermissions(
  role: AdminRoleType,
  customPermissions: AdminPermission[] = []
): AdminPermission[] {
  if (role === 'super_admin') return ALL_PERMISSIONS;
  return Array.from(new Set([...(ROLE_DEFAULT_PERMISSIONS[role] ?? []), ...customPermissions]));
}

export function hasAdminPermission(
  admin: Pick<AdminAccountDTO, 'adminRole' | 'permissions'> | null | undefined,
  required: AdminPermission
): boolean {
  if (!admin) return false;
  if (admin.adminRole === 'super_admin') return true;
  return admin.permissions.includes(required);
}

export function canAccessAdminSection(
  admin: Pick<AdminAccountDTO, 'adminRole' | 'permissions'> | null | undefined,
  section: AdminSectionId
): boolean {
  const perm = SECTION_REQUIRED_PERMISSION[section];
  if (!perm) return false;
  if (section === 'settings' && admin?.adminRole !== 'super_admin') {
    // All admins can view their own password/2FA profile security tab in settings
    return true;
  }
  return hasAdminPermission(admin, perm);
}

export { ALL_PERMISSIONS, ADMIN_ROLE_LABELS };
