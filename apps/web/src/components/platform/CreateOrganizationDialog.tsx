'use client';

import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
} from '@caredose/ui';
import type { CreateOrganizationPayload } from '@/components/shared/usePlatformWorkspace';

interface CreateOrganizationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateOrganizationPayload) => Promise<void>;
}

const SELECT_CLASS =
  'w-full h-10 rounded-lg border border-outline bg-surface px-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary';

export function CreateOrganizationDialog({
  open,
  onOpenChange,
  onCreate,
}: CreateOrganizationDialogProps) {
  const [name, setName] = useState('');
  const [organizationType, setOrganizationType] = useState<'old_age_home' | 'ngo' | 'other'>(
    'old_age_home',
  );
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [plan, setPlan] = useState<'Standard' | 'NGO'>('Standard');
  const [status, setStatus] = useState<'pending' | 'active' | 'inactive'>('active');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName('');
    setOrganizationType('old_age_home');
    setContactPerson('');
    setContactEmail('');
    setContactPhone('');
    setState('');
    setCity('');
    setAddress('');
    setPlan('Standard');
    setStatus('active');
    setError(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !submitting) {
      resetForm();
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Organization Name must be at least 2 characters.');
      return;
    }
    if (contactPerson.trim().length < 2) {
      setError('Contact Person Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setError('Please enter a valid Contact Email address.');
      return;
    }
    const phoneDigits = contactPhone.replace(/[^0-9]/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      setError('Please enter a valid Contact Mobile Number (10–15 digits).');
      return;
    }
    if (state.trim().length < 2) {
      setError('State is required.');
      return;
    }
    if (city.trim().length < 2) {
      setError('City is required.');
      return;
    }
    if (address.trim().length < 5) {
      setError('Address must be at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        organizationType,
        contactPerson: contactPerson.trim(),
        contactEmail: contactEmail.trim().toLowerCase(),
        contactPhone: contactPhone.trim(),
        state: state.trim(),
        city: city.trim(),
        address: address.trim(),
        plan,
        status,
      });
      resetForm();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create organization.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Organization</DialogTitle>
          <DialogDescription>
            Register a new care facility or NGO tenant. Contact PII is encrypted in the Identity
            Vault. Organization Admin accounts are provisioned separately.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-error/40 bg-error-container/40 px-3 py-2 text-xs text-error"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="org-name" label="Organization Name" required>
              <Input
                id="org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ananda Care Home"
                required
              />
            </FormField>

            <FormField id="org-type" label="Organization Type" required>
              <select
                id="org-type"
                value={organizationType}
                onChange={(e) =>
                  setOrganizationType(e.target.value as 'old_age_home' | 'ngo' | 'other')
                }
                className={SELECT_CLASS}
                aria-label="Organization Type"
              >
                <option value="old_age_home">Old Age Home</option>
                <option value="ngo">NGO</option>
                <option value="other">Other</option>
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="org-contact-person" label="Contact Person Name" required>
              <Input
                id="org-contact-person"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Dr. Kavita Rao"
                required
              />
            </FormField>

            <FormField id="org-contact-email" label="Contact Email" required>
              <Input
                id="org-contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contact@organization.org"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField id="org-contact-phone" label="Contact Mobile Number" required>
              <Input
                id="org-contact-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                required
              />
            </FormField>

            <FormField id="org-city" label="City" required>
              <Input
                id="org-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Bengaluru"
                required
              />
            </FormField>

            <FormField id="org-state" label="State" required>
              <Input
                id="org-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Karnataka"
                required
              />
            </FormField>
          </div>

          <FormField id="org-address" label="Address" required>
            <Input
              id="org-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street address, area, PIN code"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField id="org-plan" label="Subscription Plan" required>
              <select
                id="org-plan"
                value={plan}
                onChange={(e) => setPlan(e.target.value as 'Standard' | 'NGO')}
                className={SELECT_CLASS}
                aria-label="Subscription Plan"
              >
                <option value="Standard">Standard</option>
                <option value="NGO">NGO</option>
              </select>
            </FormField>

            <FormField id="org-status" label="Organization Status" required>
              <select
                id="org-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'pending' | 'active' | 'inactive')}
                className={SELECT_CLASS}
                aria-label="Organization Status"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="inactive">Inactive</option>
              </select>
            </FormField>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Organization'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
