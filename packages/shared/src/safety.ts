export const PRODUCT_SAFETY_BOUNDARIES = {
  /** CareDose never prescribes, diagnoses, or generates clinical decisions. */
  nonClinicalScope:
    'CareDose supports reminders, administration recordkeeping, inventory tracking, and operational alerts only.',
  prohibitedActions: [
    'prescribe_medication',
    'diagnose_condition',
    'recommend_dosage',
    'autonomous_clinical_decision',
    'infer_instruction_from_vitals_or_llm',
  ] as const,
  informationalNoticeDefault:
    'Informational summary only — not medical advice. Contact your care team for clinical questions.',
} as const;
