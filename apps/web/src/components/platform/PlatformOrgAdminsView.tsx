'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  FormField,
  InformationalNotice,
  Input,
  LoadingState,
} from '@caredose/ui';
import {
  SUPPORTED_LOCALES,
  formatOrganizationDate,
  type Locale,
} from '@caredose/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react';

interface OrganizationOption {
  id: string;
  name: string;
  slug: string;
  status: string;
}

interface OrgAdminRecord {
  userId: string;
  loginId: string;
  accountType: 'org_admin';
  role: 'org_admin';
  organizationId: string | null;
  organizationName: string | null;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  preferredLocale: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

interface OneTimeCredentialResult {
  loginId: string;
  displayName: string;
  temporaryPassword: string;
  mode: 'created' | 'reset';
}

const PAGE_SIZE = 8;

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

async function getAccessToken(): Promise<string> {
  const supabase = createBrowserSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Your session is not active. Please sign in again.');
  }
  return session.access_token;
}

export function PlatformOrgAdminsView() {
  const locale = useLocale() as Locale;

  const [admins, setAdmins] = useState<OrgAdminRecord[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  // Create Admin Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [preferredLocale, setPreferredLocale] = useState<Locale>('en');
  const [accountStatus, setAccountStatus] = useState<'active' | 'inactive'>('active');

  // View / Edit / Status / Reset / One-Time Credential Dialogs
  const [viewAdmin, setViewAdmin] = useState<OrgAdminRecord | null>(null);
  const [editAdmin, setEditAdmin] = useState<OrgAdminRecord | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editOrgId, setEditOrgId] = useState('');
  const [editLocale, setEditLocale] = useState<Locale>('en');

  const [statusTarget, setStatusTarget] = useState<OrgAdminRecord | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [resetTarget, setResetTarget] = useState<OrgAdminRecord | null>(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [oneTimeCreds, setOneTimeCreds] = useState<OneTimeCredentialResult | null>(null);
  const [copiedField, setCopiedField] = useState<'loginId' | 'password' | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      const base = getApiBaseUrl();

      const [adminsRes, orgsRes] = await Promise.all([
        fetch(`${base}/api/accounts?accountType=org_admin`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${base}/api/organizations`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (!adminsRes.ok) {
        const errBody = (await adminsRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `Failed to load Organization Admins (${adminsRes.status})`);
      }
      if (!orgsRes.ok) {
        const errBody = (await orgsRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `Failed to load Organizations (${orgsRes.status})`);
      }

      const [adminsData, orgsData] = (await Promise.all([
        adminsRes.json(),
        orgsRes.json(),
      ])) as [OrgAdminRecord[], OrganizationOption[]];

      setAdmins(adminsData);
      setOrganizations(orgsData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Organization Admins.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    const total = admins.length;
    const active = admins.filter((a) => a.isActive).length;
    const pending = admins.filter((a) => a.isActive && a.mustChangePassword).length;
    const inactive = admins.filter((a) => !a.isActive).length;
    return { total, active, pending, inactive };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((a) => {
      if (statusFilter === 'active' && !a.isActive) return false;
      if (statusFilter === 'inactive' && a.isActive) return false;
      if (statusFilter === 'pending' && (!a.isActive || !a.mustChangePassword)) return false;
      if (q) {
        const matches =
          a.displayName.toLowerCase().includes(q) ||
          a.loginId.toLowerCase().includes(q) ||
          (a.organizationName ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [admins, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAdmins.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedAdmins = filteredAdmins.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openCreateDialog = () => {
    setCreateError(null);
    setFullName('');
    setEmail('');
    setMobileNumber('');
    setOrganizationId(organizations[0]?.id ?? '');
    setPreferredLocale('en');
    setAccountStatus('active');
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (fullName.trim().length < 2) {
      setCreateError('Full Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setCreateError('Please enter a valid email address.');
      return;
    }
    if (mobileNumber.replace(/[^0-9]/g, '').length < 10) {
      setCreateError('Please enter a valid mobile number (at least 10 digits).');
      return;
    }
    if (!organizationId) {
      setCreateError('Please select an organization.');
      return;
    }

    setCreateSubmitting(true);
    try {
      const token = await getAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/api/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          accountType: 'org_admin',
          displayName: fullName.trim(),
          email: email.trim(),
          mobileNumber: mobileNumber.trim(),
          organizationId,
          preferredLocale,
          isActive: accountStatus === 'active',
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        loginId?: string;
        displayName?: string;
        temporaryPassword?: string;
      };

      if (!res.ok) {
        throw new Error(body.message ?? `Failed to create Organization Admin (${res.status})`);
      }

      setCreateOpen(false);
      if (body.loginId && body.temporaryPassword) {
        setOneTimeCreds({
          loginId: body.loginId,
          displayName: body.displayName ?? fullName.trim(),
          temporaryPassword: body.temporaryPassword,
          mode: 'created',
        });
      }
      await loadData();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create Organization Admin.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const openEditDialog = (record: OrgAdminRecord) => {
    setEditError(null);
    setEditAdmin(record);
    setEditName(record.displayName);
    setEditEmail(record.email ?? '');
    setEditMobile(record.mobileNumber ?? '');
    setEditOrgId(record.organizationId ?? '');
    setEditLocale(
      (SUPPORTED_LOCALES as readonly string[]).includes(record.preferredLocale)
        ? (record.preferredLocale as Locale)
        : 'en',
    );
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAdmin) return;
    setEditError(null);
    setEditSubmitting(true);

    try {
      const token = await getAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/api/accounts/${editAdmin.userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          displayName: editName.trim(),
          email: editEmail.trim(),
          mobileNumber: editMobile.trim(),
          preferredLocale: editLocale,
          organizationId: editOrgId || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        throw new Error(body.message ?? `Failed to update admin (${res.status})`);
      }
      setEditAdmin(null);
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update admin.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    setStatusSubmitting(true);
    try {
      const token = await getAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/api/accounts/${statusTarget.userId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !statusTarget.isActive }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Status update failed');
      }
      setStatusTarget(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update account status.');
      setStatusTarget(null);
    } finally {
      setStatusSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    setResetSubmitting(true);
    try {
      const token = await getAccessToken();
      const res = await fetch(
        `${getApiBaseUrl()}/api/accounts/${resetTarget.userId}/reset-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        temporaryPassword?: string;
      };
      if (!res.ok) {
        throw new Error(body.message ?? 'Password reset failed');
      }
      const target = resetTarget;
      setResetTarget(null);
      if (body.temporaryPassword) {
        setOneTimeCreds({
          loginId: target.loginId,
          displayName: target.displayName,
          temporaryPassword: body.temporaryPassword,
          mode: 'reset',
        });
      }
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset password.');
      setResetTarget(null);
    } finally {
      setResetSubmitting(false);
    }
  };

  const copyValue = async (field: 'loginId' | 'password', value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-heading text-on-surface flex items-center gap-2">
            <UserCog className="w-5 h-5 text-primary" aria-hidden />
            Organization Admins
          </h2>
          <p className="text-sm text-on-surface-variant">
            Provision and manage organization administrator accounts backed by Supabase Auth and
            Identity Vault.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void loadData()}
            leadingIcon={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            data-testid="create-org-admin-btn"
            onClick={openCreateDialog}
            leadingIcon={<Plus className="w-4 h-4" />}
          >
            Create Admin
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Admins', value: summary.total, tone: 'text-primary' },
          { label: 'Active Admins', value: summary.active, tone: 'text-success' },
          { label: 'Pending Activation', value: summary.pending, tone: 'text-warning' },
          { label: 'Inactive Admins', value: summary.inactive, tone: 'text-error' },
        ].map((kpi) => (
          <Card key={kpi.label} variant="elevated">
            <CardContent className="pt-5 pb-4">
              <p className={`text-2xl font-bold font-heading ${kpi.tone}`}>{kpi.value}</p>
              <p className="text-xs text-on-surface-variant mt-1">{kpi.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {errorMsg && (
        <ErrorState
          title="Unable to load Organization Admins"
          description={errorMsg}
          action={
            <Button variant="outline" onClick={() => void loadData()}>
              Retry
            </Button>
          }
        />
      )}

      <Card variant="elevated">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Admin Directory ({filteredAdmins.length})</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px]">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, ADM-ID, or org..."
                  className="pl-9"
                  aria-label="Search Organization Admins"
                />
              </div>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | 'active' | 'pending' | 'inactive');
                  setPage(1);
                }}
                className="min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending Activation</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingState label="Loading Organization Admins from Supabase..." />
          ) : paginatedAdmins.length === 0 ? (
            <EmptyState
              title="No Organization Admins found"
              description="Create an Organization Admin or adjust your search and status filters."
              action={
                <Button variant="primary" onClick={openCreateDialog}>
                  Create Admin
                </Button>
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-xs text-on-surface-variant">
                      <th className="py-2.5 pr-4 font-medium">Admin ID</th>
                      <th className="py-2.5 pr-4 font-medium">Full Name</th>
                      <th className="py-2.5 pr-4 font-medium">Organization</th>
                      <th className="py-2.5 pr-4 font-medium">Email</th>
                      <th className="py-2.5 pr-4 font-medium">Phone</th>
                      <th className="py-2.5 pr-4 font-medium">Created Date</th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                      <th className="py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {paginatedAdmins.map((admin) => (
                      <tr key={admin.userId}>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface">
                          {admin.loginId}
                        </td>
                        <td className="py-3 pr-4 font-medium text-on-surface">
                          {admin.displayName}
                        </td>
                        <td className="py-3 pr-4 text-on-surface-variant">
                          {admin.organizationName ?? admin.organizationId ?? '—'}
                        </td>
                        <td className="py-3 pr-4 text-on-surface-variant">{admin.email ?? '—'}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                          {admin.mobileNumber ?? '—'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface-variant">
                          {formatOrganizationDate(admin.createdAt, locale)}
                        </td>
                        <td className="py-3 pr-4">
                          {!admin.isActive ? (
                            <Badge variant="error">Inactive</Badge>
                          ) : admin.mustChangePassword ? (
                            <Badge variant="warning">Pending Activation</Badge>
                          ) : (
                            <Badge variant="success">Active</Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => setViewAdmin(admin)}
                              leadingIcon={<Eye className="w-3.5 h-3.5" />}
                            >
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => openEditDialog(admin)}
                              leadingIcon={<Edit3 className="w-3.5 h-3.5" />}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => setStatusTarget(admin)}
                              leadingIcon={
                                admin.isActive ? (
                                  <UserX className="w-3.5 h-3.5" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )
                              }
                            >
                              {admin.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => setResetTarget(admin)}
                              leadingIcon={<KeyRound className="w-3.5 h-3.5" />}
                            >
                              Reset PW
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-on-surface-variant">
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Organization Admin Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Organization Admin</DialogTitle>
            <DialogDescription>
              Login ID (ADM-XXXXXXXX) and temporary password are generated securely by the backend.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {createError && (
              <div className="p-3 rounded-md bg-error-container text-on-error-container text-xs">
                {createError}
              </div>
            )}

            <FormField id="create-full-name" label="Full Name" required>
              <Input
                id="create-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ananya Deshmukh"
                required
              />
            </FormField>

            <FormField id="create-email" label="Email Address" required>
              <Input
                id="create-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@carehome.org"
                required
              />
            </FormField>

            <FormField id="create-mobile" label="Mobile Number" required>
              <Input
                id="create-mobile"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91 9876543210"
                required
              />
            </FormField>

            <FormField id="create-org" label="Organization Assignment" required>
              <select
                id="create-org"
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
              >
                {organizations.length === 0 ? (
                  <option value="">No organizations available in Supabase</option>
                ) : (
                  organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.status})
                    </option>
                  ))
                )}
              </select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField id="create-locale" label="Preferred Language">
                <select
                  id="create-locale"
                  value={preferredLocale}
                  onChange={(e) => setPreferredLocale(e.target.value as Locale)}
                  className="w-full min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
                >
                  <option value="en">English (en)</option>
                  <option value="hi">Hindi (hi)</option>
                  <option value="kn">Kannada (kn)</option>
                </select>
              </FormField>

              <FormField id="create-status" label="Account Status">
                <select
                  id="create-status"
                  value={accountStatus}
                  onChange={(e) => setAccountStatus(e.target.value as 'active' | 'inactive')}
                  className="w-full min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </FormField>
            </div>

            <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant text-xs text-on-surface-variant space-y-1">
              <p>
                <strong>Admin Login ID:</strong> Auto-generated by backend (<code>ADM-XXXXXXXX</code>)
              </p>
              <p>
                <strong>Temporary Password:</strong> Cryptographically generated by backend and shown
                exactly once after creation.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={createSubmitting || organizations.length === 0}
              >
                {createSubmitting ? 'Creating...' : 'Create Admin'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Admin Details Dialog */}
      <Dialog open={Boolean(viewAdmin)} onOpenChange={(open) => !open && setViewAdmin(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Organization Admin Details</DialogTitle>
            <DialogDescription>
              Passwords are never retrieved or displayed after initial creation.
            </DialogDescription>
          </DialogHeader>
          {viewAdmin && (
            <div className="space-y-2.5 text-sm">
              <p>
                <strong>Admin ID:</strong> <span className="font-mono">{viewAdmin.loginId}</span>
              </p>
              <p>
                <strong>Full Name:</strong> {viewAdmin.displayName}
              </p>
              <p>
                <strong>Organization:</strong>{' '}
                {viewAdmin.organizationName ?? viewAdmin.organizationId ?? '—'}
              </p>
              <p>
                <strong>Email (Identity Vault):</strong> {viewAdmin.email ?? '—'}
              </p>
              <p>
                <strong>Mobile (Identity Vault):</strong>{' '}
                <span className="font-mono">{viewAdmin.mobileNumber ?? '—'}</span>
              </p>
              <p>
                <strong>Preferred Locale:</strong> {viewAdmin.preferredLocale}
              </p>
              <p>
                <strong>Status:</strong>{' '}
                {!viewAdmin.isActive
                  ? 'Inactive'
                  : viewAdmin.mustChangePassword
                    ? 'Pending First-Login Password Change'
                    : 'Active'}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="primary" onClick={() => setViewAdmin(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Admin Dialog */}
      <Dialog open={Boolean(editAdmin)} onOpenChange={(open) => !open && setEditAdmin(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Organization Admin — {editAdmin?.loginId}</DialogTitle>
            <DialogDescription>
              Update permitted profile details and organization assignment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            {editError && (
              <div className="p-3 rounded-md bg-error-container text-on-error-container text-xs">
                {editError}
              </div>
            )}
            <FormField id="edit-name" label="Full Name" required>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </FormField>
            <FormField id="edit-email" label="Email Address" required>
              <Input
                id="edit-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                required
              />
            </FormField>
            <FormField id="edit-mobile" label="Mobile Number" required>
              <Input
                id="edit-mobile"
                value={editMobile}
                onChange={(e) => setEditMobile(e.target.value)}
                required
              />
            </FormField>
            <FormField id="edit-org" label="Organization Assignment" required>
              <select
                id="edit-org"
                value={editOrgId}
                onChange={(e) => setEditOrgId(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.status})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="edit-locale" label="Preferred Language">
              <select
                id="edit-locale"
                value={editLocale}
                onChange={(e) => setEditLocale(e.target.value as Locale)}
                className="w-full min-h-[48px] px-3 rounded-md border border-outline bg-surface text-sm text-on-surface"
              >
                <option value="en">English (en)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="kn">Kannada (kn)</option>
              </select>
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditAdmin(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={editSubmitting}>
                {editSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Activate / Deactivate Confirmation Dialog */}
      <Dialog open={Boolean(statusTarget)} onOpenChange={(open) => !open && setStatusTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {statusTarget?.isActive ? 'Deactivate' : 'Activate'} Organization Admin
            </DialogTitle>
            <DialogDescription>
              Confirm {statusTarget?.isActive ? 'deactivation' : 'activation'} for{' '}
              <strong>{statusTarget?.displayName}</strong> ({statusTarget?.loginId}).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={statusTarget?.isActive ? 'destructive' : 'primary'}
              disabled={statusSubmitting}
              onClick={handleToggleStatus}
            >
              {statusSubmitting
                ? 'Updating...'
                : statusTarget?.isActive
                  ? 'Deactivate'
                  : 'Activate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password Reset Confirmation Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Organization Admin Password</DialogTitle>
            <DialogDescription>
              Generate a new cryptographic temporary password for{' '}
              <strong>{resetTarget?.displayName}</strong> ({resetTarget?.loginId}). They will be
              required to change it on next login.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={resetSubmitting} onClick={handleResetPassword}>
              {resetSubmitting ? 'Resetting...' : 'Reset Password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* One-Time Temporary Credentials Display */}
      <Dialog open={Boolean(oneTimeCreds)} onOpenChange={(open) => !open && setOneTimeCreds(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {oneTimeCreds?.mode === 'created'
                ? 'Organization Admin Created'
                : 'Temporary Password Generated'}
            </DialogTitle>
            <DialogDescription>
              Save these credentials now. The temporary password is shown exactly once and cannot be
              retrieved again.
            </DialogDescription>
          </DialogHeader>
          {oneTimeCreds && (
            <div className="space-y-3">
              <InformationalNotice
                title="First-login password change required"
                description={`${oneTimeCreds.displayName} must change this temporary password upon first sign-in.`}
              />
              <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-on-surface-variant">Admin Login ID</p>
                  <p className="font-mono font-bold text-on-surface">{oneTimeCreds.loginId}</p>
                </div>
                <Button
                  variant="outline"
                  size="compact"
                  onClick={() => void copyValue('loginId', oneTimeCreds.loginId)}
                  leadingIcon={
                    copiedField === 'loginId' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {copiedField === 'loginId' ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <div className="p-3 rounded-md bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-on-surface-variant">One-Time Temporary Password</p>
                  <p className="font-mono font-bold text-on-surface">
                    {oneTimeCreds.temporaryPassword}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="compact"
                  onClick={() => void copyValue('password', oneTimeCreds.temporaryPassword)}
                  leadingIcon={
                    copiedField === 'password' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {copiedField === 'password' ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="primary" onClick={() => setOneTimeCreds(null)}>
              I have saved these credentials
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
