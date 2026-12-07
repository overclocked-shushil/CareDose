import type { UserRole } from './roles';

export const ACCOUNT_TYPES = [
  'patient',
  'family',
  'nurse_caregiver',
  'org_admin',
  'super_admin',
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const LOGIN_ID_PREFIXES: Record<AccountType, string> = {
  patient: 'PAT',
  family: 'FAM',
  nurse_caregiver: 'NUR',
  org_admin: 'ADM',
  super_admin: 'SAD',
};

export const LOGIN_ID_REGEX = /^(PAT|FAM|NUR|ADM|SAD)-[A-Z0-9]{8}$/;

export function normalizeLoginId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidLoginId(raw: string): boolean {
  return LOGIN_ID_REGEX.test(normalizeLoginId(raw));
}

export function mapAccountTypeToUserRole(accountType: AccountType): UserRole {
  switch (accountType) {
    case 'patient':
    case 'family':
      return 'patient_family';
    case 'nurse_caregiver':
      return 'nurse_caregiver';
    case 'org_admin':
      return 'org_admin';
    case 'super_admin':
      return 'super_admin';
  }
}

const CREATABLE_BY_ROLE: Record<UserRole, readonly AccountType[]> = {
  super_admin: ['org_admin'],
  org_admin: ['nurse_caregiver', 'patient', 'family'],
  nurse_caregiver: [],
  patient_family: [],
};

export function getAllowedCreatableAccountTypes(creatorRole: UserRole): readonly AccountType[] {
  return CREATABLE_BY_ROLE[creatorRole];
}

export function canCreateAccountType(
  creatorRole: UserRole,
  targetAccountType: AccountType,
): boolean {
  return CREATABLE_BY_ROLE[creatorRole].includes(targetAccountType);
}

/**
 * Enforces both privilege hierarchy and organization scoping for account management.
 * - Super Admin can manage Org Admin (and lower org-scoped) accounts across organizations.
 * - Org Admin can only manage nurse_caregiver, patient, and family accounts within their own org.
 * - No role can manage an account of equal or higher privilege (except Super Admin managing lower roles).
 */
export function canManageTargetAccount(
  actorRole: UserRole,
  actorOrganizationId: string,
  targetAccountType: AccountType,
  targetOrganizationId: string | null,
): boolean {
  if (actorRole === 'super_admin') {
    return targetAccountType !== 'super_admin';
  }
  if (actorRole === 'org_admin') {
    const allowedTarget =
      targetAccountType === 'nurse_caregiver' ||
      targetAccountType === 'patient' ||
      targetAccountType === 'family';
    return allowedTarget && Boolean(targetOrganizationId) && targetOrganizationId === actorOrganizationId;
  }
  return false;
}
