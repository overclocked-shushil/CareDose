export const USER_ROLES = [
  'super_admin',
  'org_admin',
  'nurse_caregiver',
  'patient_family',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface RoleDefinition {
  role: UserRole;
  label: string;
  shortLabel: string;
  basePath: string;
  readOnly: boolean;
  layoutMode: 'mobile-focused' | 'desktop-workspace';
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  super_admin: {
    role: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Platform Ops',
    basePath: '/platform',
    readOnly: false,
    layoutMode: 'desktop-workspace',
  },
  org_admin: {
    role: 'org_admin',
    label: 'Organization Admin',
    shortLabel: 'Facility Admin',
    basePath: '/org',
    readOnly: false,
    layoutMode: 'desktop-workspace',
  },
  nurse_caregiver: {
    role: 'nurse_caregiver',
    label: 'Nurse / Caregiver',
    shortLabel: 'Care Staff',
    basePath: '/nurse',
    readOnly: false,
    layoutMode: 'mobile-focused',
  },
  patient_family: {
    role: 'patient_family',
    label: 'Patient / Family',
    shortLabel: 'Family Portal',
    basePath: '/family',
    readOnly: true,
    layoutMode: 'mobile-focused',
  },
};
