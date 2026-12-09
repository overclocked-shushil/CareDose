'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Textarea,
} from '@caredose/ui';
import { CheckCircle, Clock, ShieldAlert, XCircle } from 'lucide-react';
import type { DoseItem } from './workspace-data';
import type { NurseShiftRecord } from './useNurseWorkspace';

export type RecordableOutcome = 'administered' | 'refused' | 'delayed' | 'not_given';

export interface NurseConfirmDialogProps {
  pendingDose: DoseItem | null;
  activeShift: NurseShiftRecord | null;
  submitting: boolean;
  serverError: string | null;
  onConfirm: (payload: {
    status: RecordableOutcome;
    operationalNotes?: string;
  }) => Promise<void> | void;
  onClose: () => void;
}

const OUTCOME_OPTIONS: ReadonlyArray<{
  value: RecordableOutcome;
  requiresReason: boolean;
  icon: typeof CheckCircle;
}> = [
  { value: 'administered', requiresReason: false, icon: CheckCircle },
  { value: 'refused', requiresReason: true, icon: XCircle },
  { value: 'delayed', requiresReason: true, icon: Clock },
  { value: 'not_given', requiresReason: true, icon: ShieldAlert },
];

export function NurseConfirmDialog({
  pendingDose,
  activeShift,
  submitting,
  serverError,
  onConfirm,
  onClose,
}: NurseConfirmDialogProps) {
  const t = useTranslations('shells.nurse.marEventModal');
  const [outcome, setOutcome] = useState<RecordableOutcome>('administered');
  const [observation, setObservation] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (pendingDose) {
      setOutcome('administered');
      setObservation('');
      setValidationError(null);
    }
  }, [pendingDose]);

  const requiresReason = outcome !== 'administered';

  const handleSubmit = async () => {
    if (!pendingDose || submitting) return;
    if (requiresReason && !observation.trim()) {
      setValidationError(t('reasonRequiredError'));
      return;
    }
    setValidationError(null);
    await onConfirm({
      status: outcome,
      operationalNotes: observation.trim() ? observation : undefined,
    });
  };

  return (
    <Dialog open={!!pendingDose} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {pendingDose?.residentName} · {pendingDose?.room}
          </DialogDescription>
        </DialogHeader>

        {pendingDose && (
          <div className="space-y-4 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md border border-outline-variant bg-surface-container-low p-3 text-xs">
              <div>
                <span className="text-on-surface-variant">{t('resident')}:</span>{' '}
                <strong className="text-on-surface">{pendingDose.residentName}</strong>
              </div>
              <div>
                <span className="text-on-surface-variant">{t('roomBed')}:</span>{' '}
                <strong className="text-on-surface">{pendingDose.room}</strong>
              </div>
              <div>
                <span className="text-on-surface-variant">{t('medication')}:</span>{' '}
                <strong className="text-on-surface">{pendingDose.medication}</strong>
              </div>
              <div>
                <span className="text-on-surface-variant">{t('scheduledTime')}:</span>{' '}
                <strong className="font-mono text-on-surface">{pendingDose.scheduledTime}</strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-on-surface-variant">{t('instructions')}:</span>{' '}
                <strong className="text-on-surface">{pendingDose.dose}</strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-on-surface-variant">{t('currentShift')}:</span>{' '}
                <strong className="text-on-surface">
                  {activeShift
                    ? `${activeShift.shiftName} · ${activeShift.timeRange}`
                    : '—'}
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-on-surface">{t('outcomeLabel')}</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('outcomeLabel')}>
                {OUTCOME_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = outcome === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={submitting}
                      onClick={() => {
                        setOutcome(opt.value);
                        setValidationError(null);
                      }}
                      className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        selected
                          ? 'border-primary bg-primary/10 text-on-surface'
                          : 'border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden />
                      <span>{t(`outcomes.${opt.value}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <FormField
              id="mar-event-observation"
              label={t('observationLabel')}
              required={requiresReason}
              hint={requiresReason ? t('observationRequired') : t('observationOptional')}
            >
              <Textarea
                id="mar-event-observation"
                rows={3}
                disabled={submitting}
                value={observation}
                onChange={(e) => {
                  setObservation(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={t('observationPlaceholder')}
              />
            </FormField>

            {(validationError || serverError) && (
              <div
                role="alert"
                className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
              >
                {validationError ?? serverError}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" disabled={submitting} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="primary" disabled={submitting} onClick={() => void handleSubmit()}>
            {submitting ? t('saving') : t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
