'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
} from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { usePlatformWorkspace } from '@/components/shared/usePlatformWorkspace';
import { Bell, CheckCircle, Globe, Info, Lock, Settings, ShieldAlert, Wrench } from 'lucide-react';
import { PlatformSlmConfigCard } from '@/components/platform/PlatformSlmSection';

export function PlatformConfigView() {
  const t = useTranslations('shells.platform.config');
  const state = usePlatformWorkspace();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const cfg = state.draftConfig;

  const validateAndOpenConfirm = () => {
    setFeedback(null);
    if (!cfg.general.platformDisplayName.trim()) {
      setFeedback({ type: 'error', message: 'Platform display name cannot be empty.' });
      return;
    }
    if (cfg.security.sessionTimeoutMinutes < 5 || cfg.security.sessionTimeoutMinutes > 1440) {
      setFeedback({
        type: 'error',
        message: 'Session timeout must be between 5 and 1440 minutes.',
      });
      return;
    }
    if (cfg.security.passwordMinLength < 8) {
      setFeedback({
        type: 'error',
        message: 'Minimum password length must be at least 8 characters.',
      });
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = () => {
    state.saveConfigPreview();
    setConfirmOpen(false);
    setFeedback({
      type: 'success',
      message: 'Session preview configuration updated. No backend settings were modified.',
    });
  };

  const handleCancel = () => {
    state.cancelConfigChanges();
    setFeedback(null);
  };

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-bold font-heading text-on-surface">{t('title')}</h2>
          <Badge variant="primary">
            {t('envLabel')}: {cfg.environment}
          </Badge>
          {state.hasUnsavedConfigChanges && (
            <Badge variant="warning">{t('unsavedChanges')}</Badge>
          )}
        </div>
        <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
        <p className="text-xs font-mono text-on-surface-variant">
          {t('versionLabel')}: {cfg.version} · {t('lastUpdatedLabel')}: {cfg.lastUpdated}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="compact"
          disabled={!state.hasUnsavedConfigChanges}
          onClick={handleCancel}
        >
          {t('cancel')}
        </Button>
        <Button
          variant="primary"
          size="compact"
          disabled={!state.hasUnsavedConfigChanges}
          onClick={validateAndOpenConfirm}
        >
          {t('saveChanges')}
        </Button>
      </div>
    </div>
  );

  const previewBanner = (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5 p-3 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface-variant">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
        <p>{t('previewBanner')}</p>
      </div>
      {feedback && (
        <div
          className={`p-3 rounded-md border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-success/10 border-success/30 text-on-surface'
              : 'bg-error/10 border-error/30 text-error'
          }`}
        >
          <CheckCircle className="w-4 h-4 shrink-0" aria-hidden />
          <span>{feedback.message}</span>
        </div>
      )}
    </div>
  );

  const generalCard = (
    <Card variant="elevated">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Settings className="w-4 h-4 text-primary" aria-hidden />
          General Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormField id="cfg-display-name" label="Platform Display Name">
          <Input
            id="cfg-display-name"
            value={cfg.general.platformDisplayName}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                general: { ...prev.general, platformDisplayName: e.target.value },
              }))
            }
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="cfg-default-lang" label="Default Language">
            <select
              id="cfg-default-lang"
              value={cfg.general.defaultLanguage}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  general: {
                    ...prev.general,
                    defaultLanguage: e.target.value as 'en' | 'hi' | 'kn',
                  },
                }))
              }
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="en">English (en)</option>
              <option value="hi">हिन्दी (hi)</option>
              <option value="kn">ಕನ್ನಡ (kn)</option>
            </select>
          </FormField>

          <FormField id="cfg-timezone" label="Default Timezone">
            <Input
              id="cfg-timezone"
              value={cfg.general.defaultTimezone}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  general: { ...prev.general, defaultTimezone: e.target.value },
                }))
              }
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="cfg-date-format" label="Date Format">
            <select
              id="cfg-date-format"
              value={cfg.general.dateFormat}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  general: {
                    ...prev.general,
                    dateFormat: e.target.value as 'DD/MM/YYYY' | 'YYYY-MM-DD',
                  },
                }))
              }
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </FormField>

          <FormField id="cfg-time-format" label="Time Format">
            <select
              id="cfg-time-format"
              value={cfg.general.timeFormat}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  general: { ...prev.general, timeFormat: e.target.value as '24h' | '12h' },
                }))
              }
              className="w-full min-h-[44px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
            >
              <option value="24h">24-hour (IST)</option>
              <option value="12h">12-hour (AM/PM)</option>
            </select>
          </FormField>
        </div>
      </CardContent>
    </Card>
  );

  const notificationsCard = (
    <Card variant="elevated">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="w-4 h-4 text-primary" aria-hidden />
          Notification Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {(
          [
            { key: 'smsEnabled', label: 'SMS Notifications' },
            { key: 'voiceEnabled', label: 'Voice Notifications' },
            { key: 'inAppEnabled', label: 'In-App Notifications' },
            { key: 'escalationEnabled', label: 'Alert Escalation' },
          ] as const
        ).map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center justify-between gap-2 py-1.5 border-b border-outline-variant/50 cursor-pointer"
          >
            <span className="text-on-surface">{label}</span>
            <input
              type="checkbox"
              checked={cfg.notifications[key]}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  notifications: { ...prev.notifications, [key]: e.target.checked },
                }))
              }
              className="w-4 h-4 accent-primary"
            />
          </label>
        ))}

        <div className="pt-2 space-y-1.5 text-xs text-on-surface-variant">
          <div className="flex items-center justify-between">
            <span>SMS Provider Credentials</span>
            <Badge variant={cfg.notifications.smsProviderConfigured ? 'success' : 'neutral'}>
              {cfg.notifications.smsProviderConfigured ? 'Configured' : 'Not Configured'}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>Voice Provider Credentials</span>
            <Badge variant={cfg.notifications.voiceProviderConfigured ? 'success' : 'neutral'}>
              {cfg.notifications.voiceProviderConfigured ? 'Configured' : 'Not Configured'}
            </Badge>
          </div>
          <p className="pt-1">
            Provider secrets and tokens are stored server-side only and are never exposed in
            browser configuration.
          </p>
        </div>
      </CardContent>
    </Card>
  );

  const remindersCard = (
    <Card variant="elevated">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Reminder &amp; Escalation Defaults</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <label className="flex items-center justify-between gap-2 py-1.5 border-b border-outline-variant/50 cursor-pointer">
          <span className="text-on-surface">Reminder Processing Enabled</span>
          <input
            type="checkbox"
            checked={cfg.reminders.reminderProcessingEnabled}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                reminders: { ...prev.reminders, reminderProcessingEnabled: e.target.checked },
              }))
            }
            className="w-4 h-4 accent-primary"
          />
        </label>
        <label className="flex items-center justify-between gap-2 py-1.5 border-b border-outline-variant/50 cursor-pointer">
          <span className="text-on-surface">Escalation Workflow Enabled</span>
          <input
            type="checkbox"
            checked={cfg.reminders.escalationWorkflowEnabled}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                reminders: { ...prev.reminders, escalationWorkflowEnabled: e.target.checked },
              }))
            }
            className="w-4 h-4 accent-primary"
          />
        </label>
        <FormField id="cfg-max-retries" label="Default Retry Count">
          <Input
            id="cfg-max-retries"
            type="number"
            min={0}
            max={10}
            value={cfg.reminders.maxRetries}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                reminders: { ...prev.reminders, maxRetries: Number(e.target.value) || 0 },
              }))
            }
          />
        </FormField>
        <p className="text-xs text-on-surface-variant">
          Global operational defaults do not alter prescribed medication schedules or clinical
          timing.
        </p>
      </CardContent>
    </Card>
  );

  const securityCard = (
    <Card variant="elevated">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Lock className="w-4 h-4 text-primary" aria-hidden />
          Security Policy Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField id="cfg-session-timeout" label="Session Timeout (minutes)">
            <Input
              id="cfg-session-timeout"
              type="number"
              min={5}
              max={1440}
              value={cfg.security.sessionTimeoutMinutes}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  security: {
                    ...prev.security,
                    sessionTimeoutMinutes: Number(e.target.value) || 30,
                  },
                }))
              }
            />
          </FormField>
          <FormField id="cfg-lockout" label="Account Lockout Attempts">
            <Input
              id="cfg-lockout"
              type="number"
              min={3}
              max={20}
              value={cfg.security.lockoutThreshold}
              onChange={(e) =>
                state.setDraftConfig((prev) => ({
                  ...prev,
                  security: { ...prev.security, lockoutThreshold: Number(e.target.value) || 5 },
                }))
              }
            />
          </FormField>
        </div>
        <FormField id="cfg-pw-min" label="Minimum Password Length">
          <Input
            id="cfg-pw-min"
            type="number"
            min={8}
            max={64}
            value={cfg.security.passwordMinLength}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                security: { ...prev.security, passwordMinLength: Number(e.target.value) || 12 },
              }))
            }
          />
        </FormField>
        <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
          <span className="text-on-surface">Require MFA for Admin Roles</span>
          <input
            type="checkbox"
            checked={cfg.security.mfaRequiredForAdmins}
            onChange={(e) =>
              state.setDraftConfig((prev) => ({
                ...prev,
                security: { ...prev.security, mfaRequiredForAdmins: e.target.checked },
              }))
            }
            className="w-4 h-4 accent-primary"
          />
        </label>
      </CardContent>
    </Card>
  );

  const maintenanceCard = (
    <Card variant="tonal">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-warning" aria-hidden />
            Platform Maintenance
          </span>
          <Badge variant="neutral">Backend Control Unavailable</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-on-surface-variant">
        <p>
          <strong className="text-on-surface">Status:</strong>{' '}
          {cfg.maintenance.maintenanceMode ? 'Active' : 'Inactive'}
        </p>
        <p>
          <strong className="text-on-surface">Message:</strong> {cfg.maintenance.maintenanceMessage}
        </p>
        <p>
          <strong className="text-on-surface">Scheduled Window:</strong>{' '}
          {cfg.maintenance.scheduledWindow}
        </p>
        <p className="pt-1 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-warning shrink-0" aria-hidden />
          <span>
            Maintenance mode activation requires backend authorization and is disabled in Phase 1
            preview.
          </span>
        </p>
      </CardContent>
    </Card>
  );

  const localizationCard = (
    <Card variant="tonal">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Globe className="w-4 h-4 text-primary" aria-hidden />
          Localization Settings (next-intl)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs text-on-surface-variant">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="success">English (en)</Badge>
          <Badge variant="success">हिन्दी (hi)</Badge>
          <Badge variant="success">ಕನ್ನಡ (kn)</Badge>
        </div>
        <p>
          <strong className="text-on-surface">Default Locale:</strong>{' '}
          <span className="font-mono">{cfg.localization.defaultLocale}</span> ·{' '}
          <strong className="text-on-surface">Fallback:</strong>{' '}
          <span className="font-mono">{cfg.localization.fallbackLocale}</span>
        </p>
      </CardContent>
    </Card>
  );

  const confirmDialog = (
    <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('confirmTitle')}</DialogTitle>
          <DialogDescription>{t('confirmDesc')}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="ghost" size="compact" onClick={() => setConfirmOpen(false)}>
            {t('cancel')}
          </Button>
          <Button variant="primary" size="compact" onClick={handleConfirmSave}>
            {t('confirmAction')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <DeviceAdaptiveSwitch
        mobile={() => (
          <div className="space-y-4">
            {pageHeader}
            {previewBanner}
            {generalCard}
            {notificationsCard}
            {remindersCard}
            {securityCard}
            {maintenanceCard}
            {localizationCard}
            <PlatformSlmConfigCard />
          </div>
        )}
        tablet={() => (
          <div className="space-y-5">
            {pageHeader}
            {previewBanner}
            <div className="grid grid-cols-2 gap-4 items-start">
              {generalCard}
              {notificationsCard}
              {remindersCard}
              {securityCard}
              {maintenanceCard}
              {localizationCard}
              <PlatformSlmConfigCard />
            </div>
          </div>
        )}
        desktop={() => (
          <div className="space-y-6">
            {pageHeader}
            {previewBanner}
            <div className="grid grid-cols-12 gap-6 items-start">
              <div className="col-span-12 lg:col-span-6 space-y-6">
                {generalCard}
                {remindersCard}
                {localizationCard}
                <PlatformSlmConfigCard />
              </div>
              <div className="col-span-12 lg:col-span-6 space-y-6">
                {notificationsCard}
                {securityCard}
                {maintenanceCard}
              </div>
            </div>
          </div>
        )}
      />
      {confirmDialog}
    </>
  );
}
