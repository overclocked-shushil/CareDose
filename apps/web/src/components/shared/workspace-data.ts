export type DoseStatus = 'due' | 'upcoming' | 'overdue' | 'administered' | 'refused';

export interface DoseItem {
  id: string;
  residentName: string;
  room: string;
  medication: string;
  dose: string;
  scheduledTime: string;
  status: DoseStatus;
}

export interface FamilyMedicationItem {
  id: string;
  name: string;
  dose: string;
  time: string;
  status: DoseStatus;
  prescriber: string;
}

export interface CareUpdateItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  author: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  time: string;
}

export interface OrgResidentItem {
  id: string;
  name: string;
  room: string;
  activeMeds: string;
  lastCheck: string;
  status: DoseStatus;
}

export interface OrgStaffShiftItem {
  id: string;
  role: string;
  shift: string;
  assignedUnit: string;
  status: 'Active' | 'Scheduled';
}

export interface OrgInventoryItem {
  id: string;
  item: string;
  stockLevel: string;
  alertState: 'OK' | 'Low' | 'Reorder';
}

export interface PlatformTenantItem {
  id: string;
  name: string;
  region: string;
  plan: string;
  residents: string;
  status: 'active' | 'pending';
}

export interface PlatformMetricItem {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export const NURSE_PLACEHOLDER_DOSES: DoseItem[] = [
  {
    id: '1',
    residentName: 'Patient Name 1',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 1',
    dose: 'Dose',
    scheduledTime: 'Morning',
    status: 'overdue',
  },
  {
    id: '2',
    residentName: 'Patient Name 2',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 2',
    dose: 'Dose',
    scheduledTime: 'Morning',
    status: 'due',
  },
  {
    id: '3',
    residentName: 'Patient Name 3',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 3',
    dose: 'Dose',
    scheduledTime: 'Afternoon',
    status: 'due',
  },
  {
    id: '4',
    residentName: 'Patient Name 4',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 4',
    dose: 'Dose',
    scheduledTime: 'Morning',
    status: 'administered',
  },
  {
    id: '5',
    residentName: 'Patient Name 5',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 5',
    dose: 'Dose',
    scheduledTime: 'Evening',
    status: 'upcoming',
  },
  {
    id: '6',
    residentName: 'Patient Name 6',
    room: 'Room / Bed',
    medication: 'Scheduled Medication 6',
    dose: 'Dose',
    scheduledTime: 'Morning',
    status: 'refused',
  },
];

export const FAMILY_SCHEDULE_PLACEHOLDERS: FamilyMedicationItem[] = [
  {
    id: 'fm-1',
    name: 'Scheduled Medication 1',
    dose: 'Dose',
    time: 'Morning',
    status: 'administered',
    prescriber: 'Prescribing Clinician',
  },
  {
    id: 'fm-2',
    name: 'Scheduled Medication 2',
    dose: 'Dose',
    time: 'Afternoon',
    status: 'due',
    prescriber: 'Prescribing Clinician',
  },
  {
    id: 'fm-3',
    name: 'Scheduled Medication 3',
    dose: 'Dose',
    time: 'Evening',
    status: 'upcoming',
    prescriber: 'Prescribing Clinician',
  },
];

export const FAMILY_VITALS_PLACEHOLDERS = [
  { label: 'Blood Pressure', value: '—', time: 'Last recorded', note: 'Assigned Caregiver' },
  { label: 'Blood Glucose', value: '—', time: 'Last recorded', note: 'Assigned Caregiver' },
  { label: 'Temperature', value: '—', time: 'Last recorded', note: 'Assigned Caregiver' },
];

export const FAMILY_CARE_UPDATES: CareUpdateItem[] = [
  {
    id: 'cu-1',
    title: 'Morning Schedule Logged',
    detail: 'Administration record updated by authorized care staff.',
    time: 'Current Shift',
    author: 'Assigned Caregiver',
  },
  {
    id: 'cu-2',
    title: 'Routine Check Recorded',
    detail: 'General comfort and hydration check logged in care notes.',
    time: 'Current Shift',
    author: 'Assigned Caregiver',
  },
];

export const FAMILY_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'fn-1',
    title: 'Upcoming Scheduled Reminder',
    detail: 'Afternoon scheduled medication window is approaching.',
    severity: 'info',
    time: 'Today',
  },
  {
    id: 'fn-2',
    title: 'Recordkeeping Sync',
    detail: 'Read-only summary reflects authorized facility records.',
    severity: 'info',
    time: 'Today',
  },
];

export const ORG_RESIDENTS_PLACEHOLDERS: OrgResidentItem[] = [
  {
    id: 'r-1',
    name: 'Patient Name 1',
    room: 'Room / Bed',
    activeMeds: '—',
    lastCheck: 'Current Shift',
    status: 'due',
  },
  {
    id: 'r-2',
    name: 'Patient Name 2',
    room: 'Room / Bed',
    activeMeds: '—',
    lastCheck: 'Current Shift',
    status: 'administered',
  },
  {
    id: 'r-3',
    name: 'Patient Name 3',
    room: 'Room / Bed',
    activeMeds: '—',
    lastCheck: 'Current Shift',
    status: 'overdue',
  },
  {
    id: 'r-4',
    name: 'Patient Name 4',
    room: 'Room / Bed',
    activeMeds: '—',
    lastCheck: 'Current Shift',
    status: 'upcoming',
  },
];

export const ORG_STAFF_SHIFTS: OrgStaffShiftItem[] = [
  {
    id: 's-1',
    role: 'Assigned Caregiver 1',
    shift: 'Current Shift',
    assignedUnit: 'Care Unit A',
    status: 'Active',
  },
  {
    id: 's-2',
    role: 'Assigned Caregiver 2',
    shift: 'Current Shift',
    assignedUnit: 'Care Unit B',
    status: 'Active',
  },
  {
    id: 's-3',
    role: 'Assigned Caregiver 3',
    shift: 'Next Shift',
    assignedUnit: 'Care Unit A',
    status: 'Scheduled',
  },
];

export const ORG_INVENTORY_PLACEHOLDERS: OrgInventoryItem[] = [
  { id: 'inv-1', item: 'Stock Item 1', stockLevel: 'Low threshold', alertState: 'Reorder' },
  { id: 'inv-2', item: 'Stock Item 2', stockLevel: 'Low threshold', alertState: 'Low' },
  { id: 'inv-3', item: 'Stock Item 3', stockLevel: 'Sufficient', alertState: 'OK' },
];

export const PLATFORM_TENANTS_PLACEHOLDERS: PlatformTenantItem[] = [
  {
    id: 'ORG-1',
    name: 'Organization Name 1',
    region: 'Region',
    plan: 'Standard',
    residents: '—',
    status: 'active',
  },
  {
    id: 'ORG-2',
    name: 'Organization Name 2',
    region: 'Region',
    plan: 'NGO',
    residents: '—',
    status: 'active',
  },
  {
    id: 'ORG-3',
    name: 'Organization Name 3',
    region: 'Region',
    plan: 'Standard',
    residents: '—',
    status: 'pending',
  },
];

export const PLATFORM_MONITORING_METRICS: PlatformMetricItem[] = [
  { id: 'pm-1', label: 'API Service', value: 'Operational', detail: 'Health endpoint nominal' },
  { id: 'pm-2', label: 'Reminder Queue', value: 'Standby', detail: 'Worker scaffold ready' },
  { id: 'pm-3', label: 'Multi-Tenant Isolation', value: 'Enforced', detail: 'Scoped by org ID' },
];

export type NurseResidentCareStatus = 'Active Care' | 'Follow-up Needed' | 'Routine Monitoring';

export interface NurseResidentItem {
  id: string;
  name: string;
  maskedHealthId: string;
  roomBed: string;
  assignedCaregiver: string;
  residentStatus: NurseResidentCareStatus;
  doseStatus: 'overdue' | 'due' | 'upcoming' | 'administered' | 'refused';
}

export interface NurseShiftWindowItem {
  id: string;
  windowLabel: string;
  timeRange: string;
  assignedUnit: string;
  status: 'Active' | 'Upcoming' | 'Completed';
}

export type NurseAlertCategory = 'overdue' | 'due' | 'missed' | 'delayed' | 'refused' | 'not_given';

export interface NurseAlertItem {
  id: string;
  doseId?: string;
  category: NurseAlertCategory;
  title: string;
  residentName: string;
  maskedHealthId: string;
  roomBed: string;
  medication: string;
  timestamp: string;
  alertStatus: 'Open' | 'Follow-up Required' | 'Scheduled Reminder';
  note: string;
}

export const NURSE_PLACEHOLDER_RESIDENTS: NurseResidentItem[] = [
  {
    id: 'res-1',
    name: 'Patient Name 1',
    maskedHealthId: 'HID-••••-1041',
    roomBed: 'Unit A · Room 101 · Bed A',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Follow-up Needed',
    doseStatus: 'overdue',
  },
  {
    id: 'res-2',
    name: 'Patient Name 2',
    maskedHealthId: 'HID-••••-1042',
    roomBed: 'Unit A · Room 102 · Bed B',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Active Care',
    doseStatus: 'due',
  },
  {
    id: 'res-3',
    name: 'Patient Name 3',
    maskedHealthId: 'HID-••••-1043',
    roomBed: 'Unit A · Room 103 · Bed A',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Active Care',
    doseStatus: 'due',
  },
  {
    id: 'res-4',
    name: 'Patient Name 4',
    maskedHealthId: 'HID-••••-1044',
    roomBed: 'Unit B · Room 201 · Bed A',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Routine Monitoring',
    doseStatus: 'administered',
  },
  {
    id: 'res-5',
    name: 'Patient Name 5',
    maskedHealthId: 'HID-••••-1045',
    roomBed: 'Unit B · Room 202 · Bed B',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Routine Monitoring',
    doseStatus: 'upcoming',
  },
  {
    id: 'res-6',
    name: 'Patient Name 6',
    maskedHealthId: 'HID-••••-1046',
    roomBed: 'Unit B · Room 203 · Bed A',
    assignedCaregiver: 'Assigned Caregiver',
    residentStatus: 'Follow-up Needed',
    doseStatus: 'refused',
  },
];

export const NURSE_SHIFT_SCHEDULE: NurseShiftWindowItem[] = [
  {
    id: 'sw-1',
    windowLabel: 'Morning Round',
    timeRange: '06:00 – 12:00 IST',
    assignedUnit: 'Care Units A & B',
    status: 'Active',
  },
  {
    id: 'sw-2',
    windowLabel: 'Afternoon Round',
    timeRange: '12:00 – 18:00 IST',
    assignedUnit: 'Care Units A & B',
    status: 'Upcoming',
  },
  {
    id: 'sw-3',
    windowLabel: 'Evening Round',
    timeRange: '18:00 – 22:00 IST',
    assignedUnit: 'Care Units A & B',
    status: 'Upcoming',
  },
  {
    id: 'sw-4',
    windowLabel: 'Night Shift Handover',
    timeRange: '22:00 – 06:00 IST',
    assignedUnit: 'On-Duty Care Team',
    status: 'Upcoming',
  },
];

export const NURSE_EXTRA_ALERTS: NurseAlertItem[] = [
  {
    id: 'alt-missed-1',
    category: 'missed',
    title: 'Missed Administration Window',
    residentName: 'Patient Name 4',
    maskedHealthId: 'HID-••••-1044',
    roomBed: 'Unit B · Room 201 · Bed A',
    medication: 'Scheduled Medication 7',
    timestamp: 'Previous Shift · Sample Timestamp',
    alertStatus: 'Follow-up Required',
    note: 'Window closed without a recorded administration entry.',
  },
  {
    id: 'alt-delayed-1',
    category: 'delayed',
    title: 'Delayed Administration Notice',
    residentName: 'Patient Name 5',
    maskedHealthId: 'HID-••••-1045',
    roomBed: 'Unit B · Room 202 · Bed B',
    medication: 'Scheduled Medication 8',
    timestamp: 'Current Shift · Sample Timestamp',
    alertStatus: 'Open',
    note: 'Postponed within current shift schedule per operational note.',
  },
  {
    id: 'alt-not-given-1',
    category: 'not_given',
    title: 'Not Given Record Follow-up',
    residentName: 'Patient Name 3',
    maskedHealthId: 'HID-••••-1043',
    roomBed: 'Unit A · Room 103 · Bed A',
    medication: 'Scheduled Medication 9',
    timestamp: 'Previous Shift · Sample Timestamp',
    alertStatus: 'Follow-up Required',
    note: 'Withheld per authorized instruction; logged for shift review.',
  },
];

