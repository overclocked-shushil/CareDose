export type DoseStatus =
  | 'due'
  | 'upcoming'
  | 'overdue'
  | 'administered'
  | 'refused'
  | 'delayed'
  | 'not_given'
  | 'missed';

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

export type FamilyHistoryStatus =
  | 'administered'
  | 'delayed'
  | 'refused'
  | 'not_given'
  | 'missed';

export interface FamilyAdminHistoryItem {
  id: string;
  date: string;
  isoDate: string;
  scheduledWindow: 'Morning' | 'Afternoon' | 'Evening';
  medication: string;
  dose: string;
  recordedStatus: FamilyHistoryStatus;
  recordedBy: string;
  recordedAt: string;
  notes?: string;
  eventHistory?: string[];
}

export type FamilyCareUpdateCategory =
  | 'Medication Schedule Update'
  | 'Administration Record Update'
  | 'Routine Care Update'
  | 'Care Team Update'
  | 'General Facility Update';

export interface FamilyCareUpdateItem {
  id: string;
  title: string;
  category: FamilyCareUpdateCategory;
  isoDate: string;
  dateTimeLabel: string;
  author: string;
  shortDescription: string;
  fullDescription: string;
  relatedReference?: string;
}

export type FamilyNotificationCategory =
  | 'Administration Update'
  | 'Schedule Reminder'
  | 'Care Team Notice'
  | 'Facility Announcement';

export interface FamilyNotificationItem {
  id: string;
  title: string;
  category: FamilyNotificationCategory;
  detail: string;
  dateTimeLabel: string;
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  relatedReference?: string;
}

export const FAMILY_ADMIN_HISTORY_PLACEHOLDERS: FamilyAdminHistoryItem[] = [
  {
    id: 'fh-1',
    date: '03 Dec 2026',
    isoDate: '2026-12-03',
    scheduledWindow: 'Morning',
    medication: 'Scheduled Medication 1',
    dose: 'Dose A',
    recordedStatus: 'administered',
    recordedBy: 'Assigned Caregiver 1',
    recordedAt: '08:12 IST',
    notes: 'Recorded as given during the morning medication round.',
    eventHistory: [
      '08:00 IST — Scheduled Morning window opened',
      '08:12 IST — Recorded as Administered by Assigned Caregiver 1',
    ],
  },
  {
    id: 'fh-2',
    date: '03 Dec 2026',
    isoDate: '2026-12-03',
    scheduledWindow: 'Afternoon',
    medication: 'Scheduled Medication 2',
    dose: 'Dose B',
    recordedStatus: 'delayed',
    recordedBy: 'Assigned Caregiver 1',
    recordedAt: '13:45 IST',
    notes: 'Postponed within the afternoon shift window per meal schedule.',
    eventHistory: [
      '13:00 IST — Scheduled Afternoon window opened',
      '13:45 IST — Marked Delayed within shift schedule by Assigned Caregiver 1',
    ],
  },
  {
    id: 'fh-3',
    date: '02 Dec 2026',
    isoDate: '2026-12-02',
    scheduledWindow: 'Evening',
    medication: 'Scheduled Medication 3',
    dose: 'Dose C',
    recordedStatus: 'administered',
    recordedBy: 'Assigned Caregiver 2',
    recordedAt: '20:05 IST',
    notes: 'Recorded as given during evening round.',
    eventHistory: [
      '20:00 IST — Scheduled Evening window opened',
      '20:05 IST — Recorded as Administered by Assigned Caregiver 2',
    ],
  },
  {
    id: 'fh-4',
    date: '02 Dec 2026',
    isoDate: '2026-12-02',
    scheduledWindow: 'Morning',
    medication: 'Scheduled Medication 4',
    dose: 'Dose A',
    recordedStatus: 'refused',
    recordedBy: 'Assigned Caregiver 1',
    recordedAt: '08:30 IST',
    notes: 'Resident declined the scheduled dose; noted for care team review.',
    eventHistory: [
      '08:00 IST — Scheduled Morning window opened',
      '08:30 IST — Recorded as Refused by Assigned Caregiver 1',
    ],
  },
  {
    id: 'fh-5',
    date: '01 Dec 2026',
    isoDate: '2026-12-01',
    scheduledWindow: 'Afternoon',
    medication: 'Scheduled Medication 2',
    dose: 'Dose B',
    recordedStatus: 'not_given',
    recordedBy: 'Assigned Caregiver 2',
    recordedAt: '13:20 IST',
    notes: 'Withheld per authorized instruction in the resident care record.',
    eventHistory: [
      '13:00 IST — Scheduled Afternoon window opened',
      '13:20 IST — Recorded as Not Given by Assigned Caregiver 2',
    ],
  },
  {
    id: 'fh-6',
    date: '30 Nov 2026',
    isoDate: '2026-11-30',
    scheduledWindow: 'Evening',
    medication: 'Scheduled Medication 3',
    dose: 'Dose C',
    recordedStatus: 'missed',
    recordedBy: 'Shift Handover Log',
    recordedAt: '22:00 IST',
    notes: 'Evening window closed without a recorded administration entry.',
    eventHistory: [
      '20:00 IST — Scheduled Evening window opened',
      '22:00 IST — Window closed; marked Missed in shift handover log',
    ],
  },
];

export const FAMILY_CARE_UPDATES_DETAILED: FamilyCareUpdateItem[] = [
  {
    id: 'fcu-1',
    title: 'Morning Medication Round Logged',
    category: 'Administration Record Update',
    isoDate: '2026-12-03',
    dateTimeLabel: '03 Dec 2026 · 08:20 IST',
    author: 'Assigned Caregiver 1',
    shortDescription:
      'Morning medication administration record updated for the current care day.',
    fullDescription:
      'The morning medication round was completed and recorded in the facility administration log. All scheduled morning entries have been updated for family visibility.',
    relatedReference: 'Scheduled Medication 1 · Morning Window',
  },
  {
    id: 'fcu-2',
    title: 'Afternoon Schedule Timing Adjusted',
    category: 'Medication Schedule Update',
    isoDate: '2026-12-03',
    dateTimeLabel: '03 Dec 2026 · 12:15 IST',
    author: 'Care Coordinator',
    shortDescription:
      'Afternoon schedule window aligned with facility meal timing.',
    fullDescription:
      'Per the authorized schedule record, the afternoon administration window has been aligned with the standard afternoon meal schedule so reminders appear at the updated time.',
    relatedReference: 'Scheduled Medication 2 · Afternoon Window',
  },
  {
    id: 'fcu-3',
    title: 'Routine Comfort & Hydration Check',
    category: 'Routine Care Update',
    isoDate: '2026-12-02',
    dateTimeLabel: '02 Dec 2026 · 16:40 IST',
    author: 'Assigned Caregiver 2',
    shortDescription:
      'Routine afternoon comfort and hydration check logged in daily care notes.',
    fullDescription:
      'Staff completed a routine afternoon comfort and hydration check and documented the entry in the resident care log. No operational issues were noted.',
  },
  {
    id: 'fcu-4',
    title: 'Shift Caregiver Assignment Updated',
    category: 'Care Team Update',
    isoDate: '2026-12-01',
    dateTimeLabel: '01 Dec 2026 · 07:00 IST',
    author: 'Facility Administration',
    shortDescription:
      'Updated caregiver shift assignment for Care Unit A.',
    fullDescription:
      'Assigned Caregiver 1 and Assigned Caregiver 2 are scheduled for the current week’s daytime care rounds in Care Unit A. Family inquiries can be directed to the care desk.',
  },
  {
    id: 'fcu-5',
    title: 'Monthly Family Portal Summary Available',
    category: 'General Facility Update',
    isoDate: '2026-11-30',
    dateTimeLabel: '30 Nov 2026 · 10:00 IST',
    author: 'Organization Name',
    shortDescription:
      'November recordkeeping summary has been archived for family review.',
    fullDescription:
      'The facility has finalized the November administration recordkeeping archive. Families can review past entries at any time in the Administration History section.',
  },
];

export const FAMILY_NOTIFICATIONS_DETAILED: FamilyNotificationItem[] = [
  {
    id: 'fnd-1',
    title: 'Morning Dose Recorded as Administered',
    category: 'Administration Update',
    detail:
      'Scheduled Medication 1 was recorded as Administered during the 08:00 IST morning window.',
    dateTimeLabel: '03 Dec 2026 · 08:12 IST',
    severity: 'info',
    read: false,
    relatedReference: 'Scheduled Medication 1 · Morning',
  },
  {
    id: 'fnd-2',
    title: 'Afternoon Window Delayed Notice',
    category: 'Schedule Reminder',
    detail:
      'Scheduled Medication 2 was marked Delayed within the afternoon shift schedule.',
    dateTimeLabel: '03 Dec 2026 · 13:45 IST',
    severity: 'warning',
    read: false,
    relatedReference: 'Scheduled Medication 2 · Afternoon',
  },
  {
    id: 'fnd-3',
    title: 'Refused Dose Logged for Review',
    category: 'Care Team Notice',
    detail:
      'A scheduled morning dose on 02 Dec 2026 was recorded as Refused and flagged for care team follow-up.',
    dateTimeLabel: '02 Dec 2026 · 08:30 IST',
    severity: 'critical',
    read: true,
    relatedReference: 'Scheduled Medication 4 · 02 Dec 2026',
  },
  {
    id: 'fnd-4',
    title: 'Read-Only Recordkeeping Sync',
    category: 'Facility Announcement',
    detail:
      'Family portal summaries reflect authorized facility administration records in Asia/Kolkata (IST).',
    dateTimeLabel: '01 Dec 2026 · 09:00 IST',
    severity: 'info',
    read: true,
  },
];

export interface OrgStaffMemberItem {
  id: string;
  name: string;
  role: 'Nurse / Caregiver' | 'Senior Caregiver' | 'Shift Coordinator' | 'Care Aide';
  assignedUnit: string;
  shiftWindow: string;
  dutyStatus: 'On Shift' | 'Upcoming' | 'Completed' | 'Unassigned' | 'Off Duty';
  staffStatus: 'Active' | 'Inactive';
}

export interface OrgShiftSlotItem {
  id: string;
  shiftName: string;
  timeRange: string;
  assignedUnit: string;
  assignedStaff: string | null;
  status: 'On Shift' | 'Upcoming' | 'Unassigned';
}

export interface OrgInventoryDetailItem {
  id: string;
  itemName: string;
  category: string;
  strengthFormulation?: string | null;
  unit: string;
  currentStock: number;
  reorderThreshold: number;
  alertState: 'OK' | 'Low' | 'Reorder';
  batchNumber?: string | null;
  expiryDate?: string | null;
  lastUpdated: string;
  storageUnit: string;
}

export type OrgAlertCategory =
  | 'Low Stock'
  | 'Reorder Needed'
  | 'Unassigned Shift'
  | 'Overdue Round';

export interface OrgAlertItem {
  id: string;
  title: string;
  category: OrgAlertCategory;
  severity: 'warning' | 'error' | 'primary';
  targetReference: string;
  timestamp: string;
  status: 'Open' | 'Follow-up Required';
  detail: string;
}

export const ORG_STAFF_MEMBERS_PLACEHOLDERS: OrgStaffMemberItem[] = [
  {
    id: 'staff-1',
    name: 'Staff Member 1',
    role: 'Nurse / Caregiver',
    assignedUnit: 'Care Unit A',
    shiftWindow: 'Morning (06:00 – 14:00 IST)',
    dutyStatus: 'On Shift',
    staffStatus: 'Active',
  },
  {
    id: 'staff-2',
    name: 'Staff Member 2',
    role: 'Senior Caregiver',
    assignedUnit: 'Care Unit B',
    shiftWindow: 'Morning (06:00 – 14:00 IST)',
    dutyStatus: 'On Shift',
    staffStatus: 'Active',
  },
  {
    id: 'staff-3',
    name: 'Staff Member 3',
    role: 'Shift Coordinator',
    assignedUnit: 'Care Units A & B',
    shiftWindow: 'Afternoon (14:00 – 22:00 IST)',
    dutyStatus: 'Upcoming',
    staffStatus: 'Active',
  },
  {
    id: 'staff-4',
    name: 'Staff Member 4',
    role: 'Care Aide',
    assignedUnit: 'Care Unit A',
    shiftWindow: 'Afternoon (14:00 – 22:00 IST)',
    dutyStatus: 'Upcoming',
    staffStatus: 'Active',
  },
  {
    id: 'staff-5',
    name: 'Staff Member 5',
    role: 'Nurse / Caregiver',
    assignedUnit: 'Care Unit B',
    shiftWindow: 'Night (22:00 – 06:00 IST)',
    dutyStatus: 'Off Duty',
    staffStatus: 'Inactive',
  },
];

export const ORG_SHIFT_SLOTS_PLACEHOLDERS: OrgShiftSlotItem[] = [
  {
    id: 'slot-1',
    shiftName: 'Morning Shift',
    timeRange: '06:00 – 14:00 IST',
    assignedUnit: 'Care Unit A',
    assignedStaff: 'Staff Member 1',
    status: 'On Shift',
  },
  {
    id: 'slot-2',
    shiftName: 'Morning Shift',
    timeRange: '06:00 – 14:00 IST',
    assignedUnit: 'Care Unit B',
    assignedStaff: 'Staff Member 2',
    status: 'On Shift',
  },
  {
    id: 'slot-3',
    shiftName: 'Afternoon Shift',
    timeRange: '14:00 – 22:00 IST',
    assignedUnit: 'Care Unit A',
    assignedStaff: 'Staff Member 4',
    status: 'Upcoming',
  },
  {
    id: 'slot-4',
    shiftName: 'Afternoon Shift',
    timeRange: '14:00 – 22:00 IST',
    assignedUnit: 'Care Unit B',
    assignedStaff: 'Staff Member 3',
    status: 'Upcoming',
  },
  {
    id: 'slot-5',
    shiftName: 'Night Shift',
    timeRange: '22:00 – 06:00 IST',
    assignedUnit: 'Care Unit B',
    assignedStaff: null,
    status: 'Unassigned',
  },
];

export const ORG_INVENTORY_DETAILED_PLACEHOLDERS: OrgInventoryDetailItem[] = [
  {
    id: 'oid-1',
    itemName: 'Stock Item 1',
    category: 'Oral Tablet',
    unit: 'Tablets',
    currentStock: 18,
    reorderThreshold: 30,
    alertState: 'Reorder',
    lastUpdated: 'Today · Sample Timestamp',
    storageUnit: 'Unit A Cabinet',
  },
  {
    id: 'oid-2',
    itemName: 'Stock Item 2',
    category: 'Capsule',
    unit: 'Capsules',
    currentStock: 35,
    reorderThreshold: 30,
    alertState: 'Low',
    lastUpdated: 'Today · Sample Timestamp',
    storageUnit: 'Unit B Cabinet',
  },
  {
    id: 'oid-3',
    itemName: 'Stock Item 3',
    category: 'Oral Tablet',
    unit: 'Tablets',
    currentStock: 120,
    reorderThreshold: 40,
    alertState: 'OK',
    lastUpdated: 'Yesterday · Sample Timestamp',
    storageUnit: 'Central Store',
  },
  {
    id: 'oid-4',
    itemName: 'Stock Item 4',
    category: 'Liquid Solution',
    unit: 'Bottles',
    currentStock: 14,
    reorderThreshold: 5,
    alertState: 'OK',
    lastUpdated: 'Yesterday · Sample Timestamp',
    storageUnit: 'Central Store',
  },
];

export const ORG_ALERTS_PLACEHOLDERS: OrgAlertItem[] = [
  {
    id: 'oa-1',
    title: 'Reorder Threshold Reached',
    category: 'Reorder Needed',
    severity: 'error',
    targetReference: 'Stock Item 1 · Unit A Cabinet',
    timestamp: 'Current Shift · Sample Timestamp',
    status: 'Follow-up Required',
    detail: 'Current stock (18 tablets) is below the configured reorder threshold (30 tablets).',
  },
  {
    id: 'oa-2',
    title: 'Low Stock Buffer Warning',
    category: 'Low Stock',
    severity: 'warning',
    targetReference: 'Stock Item 2 · Unit B Cabinet',
    timestamp: 'Current Shift · Sample Timestamp',
    status: 'Open',
    detail: 'Stock level is approaching the reorder threshold for the current week.',
  },
  {
    id: 'oa-3',
    title: 'Unassigned Night Shift Slot',
    category: 'Unassigned Shift',
    severity: 'warning',
    targetReference: 'Night Shift (22:00 – 06:00 IST) · Care Unit B',
    timestamp: 'Upcoming Shift · Sample Timestamp',
    status: 'Follow-up Required',
    detail: 'No staff member is currently assigned to the upcoming Night Shift in Care Unit B.',
  },
  {
    id: 'oa-4',
    title: 'Overdue Administration Round Item',
    category: 'Overdue Round',
    severity: 'error',
    targetReference: 'Patient Name 3 · Room / Bed',
    timestamp: 'Current Shift · Sample Timestamp',
    status: 'Open',
    detail: 'A scheduled medication entry is marked Overdue in the facility roster.',
  },
];

export type PlatformServiceStatus = 'Operational' | 'Degraded' | 'Unavailable' | 'Unknown';

export type PlatformServiceCategory =
  | 'Core Infrastructure'
  | 'Background Jobs'
  | 'Messaging Providers';

export interface PlatformServiceItem {
  id: string;
  service: string;
  description: string;
  category: PlatformServiceCategory;
  status: PlatformServiceStatus;
  lastChecked: string;
  lastCheckedIso: string;
  lastSuccessfulCheck: string;
  detailSummary: string;
}

export interface PlatformJobQueueItem {
  id: string;
  category:
    | 'Medication Reminder Jobs'
    | 'SMS Notification Jobs'
    | 'Voice Call Jobs'
    | 'Alert Escalation Jobs'
    | 'Inventory Expiry Jobs';
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  retryCount: number;
  deadLetterCount: number;
}

export interface PlatformNotificationServiceItem {
  id: string;
  channel: 'SMS Provider' | 'Voice Provider';
  connectionStatus: PlatformServiceStatus;
  pendingCount: number;
  failedCount: number;
  lastAttempt: string;
  deliveryStatus: string;
}

export type PlatformAuditCategory =
  | 'Authentication Events'
  | 'Organization Events'
  | 'Administrative Events'
  | 'Security Events'
  | 'System Events';

export type PlatformAuditOutcome = 'Success' | 'Failure' | 'Denied';

export interface PlatformAuditEventItem {
  eventId: string;
  timestamp: string;
  isoDate: string;
  actor: string;
  actorId: string;
  role: string;
  organizationId: string | null;
  organizationName: string;
  category: PlatformAuditCategory;
  eventType: string;
  resourceType: string;
  resourceId: string;
  outcome: PlatformAuditOutcome;
  correlationId: string;
  ipAddress: string;
  metadataSummary: string;
}

export interface PlatformConfigState {
  version: string;
  lastUpdated: string;
  environment: 'Development' | 'Staging' | 'Production';
  general: {
    platformDisplayName: string;
    defaultLanguage: 'en' | 'hi' | 'kn';
    defaultTimezone: string;
    dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD';
    timeFormat: '24h' | '12h';
  };
  notifications: {
    smsEnabled: boolean;
    voiceEnabled: boolean;
    inAppEnabled: boolean;
    retryPolicy: string;
    escalationEnabled: boolean;
    smsProviderConfigured: boolean;
    voiceProviderConfigured: boolean;
  };
  reminders: {
    reminderProcessingEnabled: boolean;
    escalationWorkflowEnabled: boolean;
    maxRetries: number;
    preferredChannel: 'In-App + SMS' | 'In-App Only' | 'SMS + Voice';
  };
  security: {
    sessionTimeoutMinutes: number;
    mfaRequiredForAdmins: boolean;
    lockoutThreshold: number;
    passwordMinLength: number;
  };
  maintenance: {
    backendSupported: boolean;
    maintenanceMode: boolean;
    maintenanceMessage: string;
    scheduledWindow: string;
  };
  localization: {
    defaultLocale: 'en' | 'hi' | 'kn';
    fallbackLocale: 'en';
    supportedLocales: readonly ('en' | 'hi' | 'kn')[];
  };
}

export const PLATFORM_SERVICES_PLACEHOLDERS: PlatformServiceItem[] = [
  {
    id: 'svc-api',
    service: 'API Service',
    description: 'Backend API health',
    category: 'Core Infrastructure',
    status: 'Operational',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Today · Sample Timestamp',
    detailSummary: 'Health endpoint scaffold reachable in local development preview.',
  },
  {
    id: 'svc-pg',
    service: 'PostgreSQL',
    description: 'Database connectivity',
    category: 'Core Infrastructure',
    status: 'Unknown',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Not connected in Phase 1 preview',
    detailSummary: 'Database connectivity check is simulated in preview mode; no credentials exposed.',
  },
  {
    id: 'svc-redis',
    service: 'Redis',
    description: 'Queue/cache connectivity',
    category: 'Core Infrastructure',
    status: 'Unknown',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Not connected in Phase 1 preview',
    detailSummary: 'Redis connection check is simulated in preview mode.',
  },
  {
    id: 'svc-worker',
    service: 'Reminder Worker',
    description: 'Background job processing',
    category: 'Background Jobs',
    status: 'Degraded',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Today · Sample Timestamp',
    detailSummary: 'Worker running in Phase 1 stub mode without live BullMQ broker.',
  },
  {
    id: 'svc-sms',
    service: 'SMS Provider',
    description: 'SMS integration status',
    category: 'Messaging Providers',
    status: 'Unknown',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Not configured in preview',
    detailSummary: 'Provider webhook and credentials are managed server-side only.',
  },
  {
    id: 'svc-voice',
    service: 'Voice Provider',
    description: 'Voice integration status',
    category: 'Messaging Providers',
    status: 'Unavailable',
    lastChecked: 'Today · Sample Timestamp',
    lastCheckedIso: '2026-12-03',
    lastSuccessfulCheck: 'Not configured in preview',
    detailSummary: 'Voice provider integration is disabled in Phase 1 preview.',
  },
];

export const PLATFORM_JOB_QUEUES_PLACEHOLDERS: PlatformJobQueueItem[] = [
  {
    id: 'jq-1',
    category: 'Medication Reminder Jobs',
    waiting: 4,
    active: 1,
    completed: 18,
    failed: 0,
    retryCount: 0,
    deadLetterCount: 0,
  },
  {
    id: 'jq-2',
    category: 'SMS Notification Jobs',
    waiting: 2,
    active: 0,
    completed: 11,
    failed: 1,
    retryCount: 1,
    deadLetterCount: 0,
  },
  {
    id: 'jq-3',
    category: 'Voice Call Jobs',
    waiting: 0,
    active: 0,
    completed: 0,
    failed: 0,
    retryCount: 0,
    deadLetterCount: 0,
  },
  {
    id: 'jq-4',
    category: 'Alert Escalation Jobs',
    waiting: 1,
    active: 0,
    completed: 5,
    failed: 0,
    retryCount: 0,
    deadLetterCount: 0,
  },
  {
    id: 'jq-5',
    category: 'Inventory Expiry Jobs',
    waiting: 0,
    active: 0,
    completed: 3,
    failed: 0,
    retryCount: 0,
    deadLetterCount: 0,
  },
];

export const PLATFORM_NOTIFICATION_SERVICES_PLACEHOLDERS: PlatformNotificationServiceItem[] = [
  {
    id: 'ns-sms',
    channel: 'SMS Provider',
    connectionStatus: 'Unknown',
    pendingCount: 2,
    failedCount: 1,
    lastAttempt: 'Today · Sample Timestamp',
    deliveryStatus: 'Preview mode — no live webhook',
  },
  {
    id: 'ns-voice',
    channel: 'Voice Provider',
    connectionStatus: 'Unavailable',
    pendingCount: 0,
    failedCount: 0,
    lastAttempt: 'Not attempted in preview',
    deliveryStatus: 'Provider disabled in preview',
  },
];

export const PLATFORM_AUDIT_LOGS_PLACEHOLDERS: PlatformAuditEventItem[] = [
  {
    eventId: 'EVT-9001',
    timestamp: '03 Dec 2026 · 14:22 IST',
    isoDate: '2026-12-03',
    actor: 'Super Admin',
    actorId: 'usr-sa-01',
    role: 'Super Admin',
    organizationId: 'ORG-1',
    organizationName: 'Organization Name 1',
    category: 'Organization Events',
    eventType: 'Organization Updated',
    resourceType: 'Organization',
    resourceId: 'ORG-1',
    outcome: 'Success',
    correlationId: 'req-7f12a9',
    ipAddress: '10.0.•••.12',
    metadataSummary: 'Updated plan metadata (preview sample; secrets redacted).',
  },
  {
    eventId: 'EVT-9002',
    timestamp: '03 Dec 2026 · 13:10 IST',
    isoDate: '2026-12-03',
    actor: 'Unknown Principal',
    actorId: 'usr-unknown',
    role: 'Unauthenticated',
    organizationId: 'ORG-2',
    organizationName: 'Organization Name 2',
    category: 'Security Events',
    eventType: 'Cross-Tenant Access Denial',
    resourceType: 'TenantRecord',
    resourceId: 'ORG-2',
    outcome: 'Denied',
    correlationId: 'req-4a91c3',
    ipAddress: '192.0.•••.44',
    metadataSummary: 'Cross-tenant access attempt blocked by tenant isolation policy.',
  },
  {
    eventId: 'EVT-9003',
    timestamp: '03 Dec 2026 · 11:05 IST',
    isoDate: '2026-12-03',
    actor: 'Super Admin',
    actorId: 'usr-sa-01',
    role: 'Super Admin',
    organizationId: null,
    organizationName: 'Platform Operations',
    category: 'Administrative Events',
    eventType: 'Platform Configuration Changes',
    resourceType: 'PlatformConfig',
    resourceId: 'cfg-global',
    outcome: 'Success',
    correlationId: 'req-3c80b2',
    ipAddress: '10.0.•••.12',
    metadataSummary: 'Reviewed global timezone setting (Asia/Kolkata).',
  },
  {
    eventId: 'EVT-9004',
    timestamp: '02 Dec 2026 · 19:40 IST',
    isoDate: '2026-12-02',
    actor: 'Org Admin 1',
    actorId: 'usr-oa-01',
    role: 'Org Admin',
    organizationId: 'ORG-1',
    organizationName: 'Organization Name 1',
    category: 'Authentication Events',
    eventType: 'Login Success',
    resourceType: 'Session',
    resourceId: 'sess-redacted',
    outcome: 'Success',
    correlationId: 'req-2b19d8',
    ipAddress: '10.0.•••.28',
    metadataSummary: 'Authenticated session initiated; tokens redacted.',
  },
  {
    eventId: 'EVT-9005',
    timestamp: '02 Dec 2026 · 16:15 IST',
    isoDate: '2026-12-02',
    actor: 'Reminder Worker',
    actorId: 'svc-worker-01',
    role: 'System Service',
    organizationId: null,
    organizationName: 'Platform Operations',
    category: 'System Events',
    eventType: 'Background Job Failure',
    resourceType: 'JobQueue',
    resourceId: 'jq-sms',
    outcome: 'Failure',
    correlationId: 'req-8e04f1',
    ipAddress: 'internal',
    metadataSummary: 'SMS notification job failed in preview stub mode.',
  },
  {
    eventId: 'EVT-9006',
    timestamp: '01 Dec 2026 · 09:30 IST',
    isoDate: '2026-12-01',
    actor: 'Unknown Principal',
    actorId: 'usr-unknown',
    role: 'Unauthenticated',
    organizationId: 'ORG-3',
    organizationName: 'Organization Name 3',
    category: 'Authentication Events',
    eventType: 'Login Failure',
    resourceType: 'AuthAttempt',
    resourceId: 'auth-redacted',
    outcome: 'Failure',
    correlationId: 'req-1d55e7',
    ipAddress: '198.51.•••.19',
    metadataSummary: 'Invalid credentials attempt logged; credentials never stored in audit.',
  },
  {
    eventId: 'EVT-9007',
    timestamp: '30 Nov 2026 · 15:00 IST',
    isoDate: '2026-11-30',
    actor: 'Super Admin',
    actorId: 'usr-sa-01',
    role: 'Super Admin',
    organizationId: 'ORG-3',
    organizationName: 'Organization Name 3',
    category: 'Organization Events',
    eventType: 'Organization Created',
    resourceType: 'Organization',
    resourceId: 'ORG-3',
    outcome: 'Success',
    correlationId: 'req-0a42c6',
    ipAddress: '10.0.•••.12',
    metadataSummary: 'Created organization onboarding record (ORG-3).',
  },
];

export const INITIAL_PLATFORM_CONFIG_PLACEHOLDER: PlatformConfigState = {
  version: 'v1.0.0-preview',
  lastUpdated: '03 Dec 2026 · 10:00 IST (Sample)',
  environment: 'Development',
  general: {
    platformDisplayName: 'CareDose',
    defaultLanguage: 'en',
    defaultTimezone: 'Asia/Kolkata',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '24h',
  },
  notifications: {
    smsEnabled: true,
    voiceEnabled: false,
    inAppEnabled: true,
    retryPolicy: '3 retries · exponential backoff',
    escalationEnabled: true,
    smsProviderConfigured: false,
    voiceProviderConfigured: false,
  },
  reminders: {
    reminderProcessingEnabled: true,
    escalationWorkflowEnabled: true,
    maxRetries: 3,
    preferredChannel: 'In-App + SMS',
  },
  security: {
    sessionTimeoutMinutes: 30,
    mfaRequiredForAdmins: true,
    lockoutThreshold: 5,
    passwordMinLength: 12,
  },
  maintenance: {
    backendSupported: false,
    maintenanceMode: false,
    maintenanceMessage: 'Scheduled platform maintenance is currently inactive.',
    scheduledWindow: 'None scheduled',
  },
  localization: {
    defaultLocale: 'en',
    fallbackLocale: 'en',
    supportedLocales: ['en', 'hi', 'kn'],
  },
};




