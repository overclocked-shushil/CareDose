'use client';

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@caredose/ui';
import { CheckCircle } from 'lucide-react';
import type { DoseItem } from './workspace-data';

export interface NurseConfirmDialogProps {
  pendingDose: DoseItem | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function NurseConfirmDialog({ pendingDose, onConfirm, onClose }: NurseConfirmDialogProps) {
  return (
    <Dialog open={!!pendingDose} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Administration</DialogTitle>
          <DialogDescription>
            Record administration of{' '}
            <strong>
              {pendingDose?.medication} ({pendingDose?.dose})
            </strong>{' '}
            for{' '}
            <strong>
              {pendingDose?.residentName} ({pendingDose?.room})
            </strong>
            ?
            <br />
            <span className="text-xs">
              Scheduled: <span className="font-mono">{pendingDose?.scheduledTime}</span>
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-3 mt-4">
          <Button
            variant="primary"
            onClick={onConfirm}
            leadingIcon={<CheckCircle className="w-4 h-4" />}
          >
            Confirm
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
        <p className="text-xs text-on-surface-variant mt-2">
          Informational recordkeeping preview — no data is persisted.
        </p>
      </DialogContent>
    </Dialog>
  );
}
