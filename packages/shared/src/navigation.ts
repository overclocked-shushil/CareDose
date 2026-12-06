import type { UserRole } from './roles';

export interface PortalNavItem {
  id: string;
  translationKey: string;
  href: string;
  iconName: string;
}

export const PORTAL_NAVIGATION: Record<Exclude<UserRole, never>, readonly PortalNavItem[]> = {
  patient_family: [
    {
      id: 'today',
      translationKey: 'nav.patient.today',
      href: '/family',
      iconName: 'Pill',
    },
    {
      id: 'care-team',
      translationKey: 'nav.patient.careTeam',
      href: '/family/care-team',
      iconName: 'Headset',
    },
    {
      id: 'consent',
      translationKey: 'nav.patient.consent',
      href: '/family/consent',
      iconName: 'ShieldCheck',
    },
  ],
  nurse_caregiver: [
    {
      id: 'mar-log',
      translationKey: 'nav.nurse.marLog',
      href: '/shells/nurse',
      iconName: 'ClipboardCheck',
    },
    {
      id: 'handover',
      translationKey: 'nav.nurse.handover',
      href: '/shells/nurse/handover',
      iconName: 'FileText',
    },
    {
      id: 'residents',
      translationKey: 'nav.nurse.residents',
      href: '/shells/nurse/residents',
      iconName: 'Users',
    },
    {
      id: 'alerts',
      translationKey: 'nav.nurse.alerts',
      href: '/shells/nurse/alerts',
      iconName: 'Bell',
    },
  ],
  org_admin: [
    {
      id: 'overview',
      translationKey: 'nav.org.overview',
      href: '/org',
      iconName: 'LayoutDashboard',
    },
    {
      id: 'staff',
      translationKey: 'nav.org.staff',
      href: '/org/staff',
      iconName: 'BadgeCheck',
    },
    {
      id: 'residents',
      translationKey: 'nav.org.residents',
      href: '/org/residents',
      iconName: 'ShieldCheck',
    },
    {
      id: 'audit',
      translationKey: 'nav.org.audit',
      href: '/org/audit',
      iconName: 'ClipboardCheck',
    },
    {
      id: 'settings',
      translationKey: 'nav.org.settings',
      href: '/org/settings',
      iconName: 'Settings',
    },
  ],
  super_admin: [
    {
      id: 'tenants',
      translationKey: 'nav.platform.tenants',
      href: '/platform',
      iconName: 'Building2',
    },
    {
      id: 'health',
      translationKey: 'nav.platform.health',
      href: '/platform/health',
      iconName: 'Activity',
    },
    {
      id: 'security',
      translationKey: 'nav.platform.security',
      href: '/platform/security',
      iconName: 'Lock',
    },
    {
      id: 'billing',
      translationKey: 'nav.platform.billing',
      href: '/platform/billing',
      iconName: 'CreditCard',
    },
    {
      id: 'audit',
      translationKey: 'nav.platform.audit',
      href: '/platform/audit',
      iconName: 'History',
    },
  ],
};
