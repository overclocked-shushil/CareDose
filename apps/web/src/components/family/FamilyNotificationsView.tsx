'use client';

import { Badge, Button, Card, CardContent } from '@caredose/ui';
import { DeviceAdaptiveSwitch } from '@/components/shared/DeviceAdaptiveSwitch';
import { useFamilyWorkspace } from '@/components/shared/useFamilyWorkspace';
import type {
  FamilyNotificationCategory,
  FamilyNotificationItem,
} from '@/components/shared/workspace-data';
import { Bell, CheckCheck, Clock, Info } from 'lucide-react';

const NOTIFICATION_CATEGORIES: readonly ('all' | FamilyNotificationCategory)[] = [
  'all',
  'Administration Update',
  'Schedule Reminder',
  'Care Team Notice',
  'Facility Announcement',
];

function getSeverityBadgeVariant(
  severity: FamilyNotificationItem['severity'],
): 'primary' | 'warning' | 'error' {
  if (severity === 'critical') return 'error';
  if (severity === 'warning') return 'warning';
  return 'primary';
}

function NotificationCard({
  item,
  onToggleRead,
}: {
  item: FamilyNotificationItem;
  onToggleRead: (id: string) => void;
}) {
  return (
    <Card variant={item.read ? 'tonal' : 'elevated'}>
      <CardContent className="py-4 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={getSeverityBadgeVariant(item.severity)}>{item.category}</Badge>
              {!item.read && <Badge variant="error">Unread</Badge>}
            </div>
            <h3 className="font-semibold text-sm text-on-surface">{item.title}</h3>
          </div>
          <span className="text-xs font-mono text-on-surface-variant flex items-center gap-1 shrink-0">
            <Clock className="w-3.5 h-3.5" aria-hidden />
            {item.dateTimeLabel}
          </span>
        </div>

        <p className="text-sm text-on-surface-variant">{item.detail}</p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs font-mono text-on-surface-variant">
            {item.relatedReference ? `Ref: ${item.relatedReference}` : 'Facility Notice'}
          </span>
          <Button
            variant="outline"
            size="compact"
            onClick={() => onToggleRead(item.id)}
          >
            {item.read ? 'Mark unread' : 'Mark as read'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function FamilyNotificationsView() {
  const state = useFamilyWorkspace();

  const pageHeader = (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-xl font-bold font-heading text-on-surface">Notifications</h2>
        <p className="text-sm text-on-surface-variant mt-0.5">
          Medication reminders and facility updates shared with your family portal.
        </p>
      </div>
      {state.unreadNotificationCount > 0 && (
        <Button
          variant="outline"
          size="compact"
          onClick={state.markAllNotificationsRead}
          leadingIcon={<CheckCheck className="w-4 h-4" />}
        >
          Mark all read
        </Button>
      )}
    </div>
  );

  const previewNotice = (
    <div className="flex items-start gap-2.5 p-3 rounded-md bg-surface-container border border-outline-variant text-xs text-on-surface-variant">
      <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
      <p>
        Notification preferences and read states are shown in session preview mode only and do not
        persist to a backend service in this phase.
      </p>
    </div>
  );

  const filterControls = (mobile: boolean) => (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {(['all', 'unread', 'read'] as const).map((rf) => (
          <Button
            key={rf}
            variant={state.notificationReadFilter === rf ? 'primary' : 'outline'}
            size="compact"
            className="capitalize shrink-0"
            onClick={() => state.setNotificationReadFilter(rf)}
          >
            {rf === 'all'
              ? `All (${state.notificationsDetailed.length})`
              : rf === 'unread'
                ? `Unread (${state.unreadNotificationCount})`
                : `Read (${state.notificationsDetailed.length - state.unreadNotificationCount})`}
          </Button>
        ))}
      </div>

      <div
        className={
          mobile
            ? 'flex items-center gap-1.5 overflow-x-auto max-w-full pb-1'
            : 'flex flex-wrap items-center gap-1.5 min-w-0'
        }
      >
        {NOTIFICATION_CATEGORIES.map((category) => (
          <Button
            key={category}
            variant={state.notificationCategoryFilter === category ? 'primary' : 'outline'}
            size="compact"
            className="shrink-0"
            onClick={() => state.setNotificationCategoryFilter(category)}
          >
            {category === 'all' ? 'All Categories' : category}
          </Button>
        ))}
      </div>
    </div>
  );

  const notificationList =
    state.filteredNotifications.length === 0 ? (
      <Card variant="tonal">
        <CardContent className="py-6 text-center space-y-1.5">
          <Bell className="w-6 h-6 text-on-surface-variant mx-auto" aria-hidden />
          <p className="text-sm text-on-surface-variant">
            No notifications match the selected filters.
          </p>
        </CardContent>
      </Card>
    ) : (
      <div className="space-y-3">
        {state.filteredNotifications.map((item) => (
          <NotificationCard
            key={item.id}
            item={item}
            onToggleRead={state.toggleNotificationRead}
          />
        ))}
      </div>
    );

  return (
    <DeviceAdaptiveSwitch
      mobile={() => (
        <div className="space-y-4">
          {pageHeader}
          {previewNotice}
          {filterControls(true)}
          {notificationList}
        </div>
      )}
      tablet={() => (
        <div className="space-y-5">
          {pageHeader}
          {previewNotice}
          {filterControls(false)}
          {notificationList}
        </div>
      )}
      desktop={() => (
        <div className="space-y-6">
          {pageHeader}
          {previewNotice}
          {filterControls(false)}
          {notificationList}
        </div>
      )}
    />
  );
}
