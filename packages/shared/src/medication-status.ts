export const MEDICATION_STATUS_VALUES = [
  'upcoming',
  'due',
  'overdue',
  'administered',
  'delayed',
  'refused',
  'not_given',
  'missed',
] as const;

export type MedicationStatus = (typeof MEDICATION_STATUS_VALUES)[number];

export type StatusSemanticTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'error'
  | 'tertiary';

export type MedicationStatusIconName =
  | 'Clock'
  | 'BellRing'
  | 'AlertTriangle'
  | 'CheckCircle2'
  | 'Timer'
  | 'Ban'
  | 'PauseCircle'
  | 'XCircle';

export interface MedicationStatusDescriptor {
  key: MedicationStatus;
  /** Canonical CareDose vocabulary label */
  label: string;
  /** Semantic palette tone mapped to CareDose light/dark tokens */
  tone: StatusSemanticTone;
  /** Lucide icon name paired with label so color is never the sole indicator */
  iconName: MedicationStatusIconName;
  /** Whether the dose window has reached a logged/closed outcome */
  isTerminal: boolean;
  /** Plain-language guidance for screen readers and tooltips */
  description: string;
}

export const MEDICATION_STATUS_MAP: Record<MedicationStatus, MedicationStatusDescriptor> = {
  upcoming: {
    key: 'upcoming',
    label: 'Upcoming',
    tone: 'neutral',
    iconName: 'Clock',
    isTerminal: false,
    description: 'Scheduled later in the current care day.',
  },
  due: {
    key: 'due',
    label: 'Due',
    tone: 'primary',
    iconName: 'BellRing',
    isTerminal: false,
    description: 'Within the active scheduled administration window.',
  },
  overdue: {
    key: 'overdue',
    label: 'Overdue',
    tone: 'warning',
    iconName: 'AlertTriangle',
    isTerminal: false,
    description: 'Past the scheduled window and awaiting nurse follow-up.',
  },
  administered: {
    key: 'administered',
    label: 'Administered',
    tone: 'success',
    iconName: 'CheckCircle2',
    isTerminal: true,
    description: 'Recorded as given by an authorized caregiver.',
  },
  delayed: {
    key: 'delayed',
    label: 'Delayed',
    tone: 'warning',
    iconName: 'Timer',
    isTerminal: false,
    description: 'Postponed intentionally within the care shift schedule.',
  },
  refused: {
    key: 'refused',
    label: 'Refused',
    tone: 'tertiary',
    iconName: 'Ban',
    isTerminal: true,
    description: 'Resident declined the scheduled dose; recorded by staff.',
  },
  not_given: {
    key: 'not_given',
    label: 'Not Given',
    tone: 'tertiary',
    iconName: 'PauseCircle',
    isTerminal: true,
    description: 'Withheld per authorized instruction or operational note.',
  },
  missed: {
    key: 'missed',
    label: 'Missed',
    tone: 'error',
    iconName: 'XCircle',
    isTerminal: true,
    description: 'Administration window closed without a recorded dose.',
  },
};

export const MEDICATION_STATUS_LIST: readonly MedicationStatusDescriptor[] =
  MEDICATION_STATUS_VALUES.map((status) => MEDICATION_STATUS_MAP[status]);
