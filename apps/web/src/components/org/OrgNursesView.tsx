'use client';

import { useCallback, useEffect, useState } from 'react';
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
import { SUPPORTED_LOCALES, type Locale } from '@caredose/shared';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
} from 'lucide-react';

type StaffRole = 'registered_nurse' | 'senior_nurse' | 'caregiver' | 'nursing_assistant';
type EmploymentStatus = 'active' | 'inactive' | 'on_leave';
type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'not_applicable';

interface StaffSummaryItem {
  id: string;
  orgId: string;
  userId: string;
  employeeId: string;
  loginId: string;
  fullName: string;
  staffRole: StaffRole;
  employmentStatus: EmploymentStatus;
  joiningDate: string;
  preferredLocale: string;
  assignedShift: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

interface StaffDetailItem extends StaffSummaryItem {
  dateOfBirth: string | null;
  mobileNumber: string | null;
  email: string | null;
  gender: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  emergencyContactName: string | null;
  emergencyContactMobile: string | null;
  emergencyContactRelationship: string | null;
  qualification: string | null;
  qualificationInstitution: string | null;
  qualificationCompletionYear: string | null;
  professionalRegistrationNumber: string | null;
  registrationCouncil: string | null;
  registrationState: string | null;
  hasLoginAccount: boolean;
  accountStatus: 'active' | 'inactive' | null;
  mustChangePassword: boolean | null;
  shifts: Array<{
    id: string;
    shiftLabel: string;
    shiftStartHourIst: number;
    assignedUnit: string | null;
    status: string;
  }>;
}

const PAGE_SIZE = 8;
const SELECT_CLASS =
  'w-full h-10 rounded-lg border border-outline bg-surface px-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary';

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

function roleLabel(role: StaffRole): string {
  switch (role) {
    case 'registered_nurse':
      return 'Registered Nurse';
    case 'senior_nurse':
      return 'Senior Nurse';
    case 'caregiver':
      return 'Caregiver';
    case 'nursing_assistant':
      return 'Nursing Assistant';
  }
}

function statusBadgeVariant(status: EmploymentStatus): 'success' | 'warning' | 'error' {
  if (status === 'active') return 'success';
  if (status === 'on_leave') return 'warning';
  return 'error';
}

function statusLabel(status: EmploymentStatus): string {
  if (status === 'active') return 'Active';
  if (status === 'on_leave') return 'On Leave';
  return 'Inactive';
}

export function OrgNursesView() {
  const [staff, setStaff] = useState<StaffSummaryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({
    totalStaff: 0,
    activeStaff: 0,
    inactiveStaff: 0,
    onLeaveStaff: 0,
  });

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | EmploymentStatus>('all');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StaffDetailItem | null>(null);
  const [viewTarget, setViewTarget] = useState<StaffDetailItem | null>(null);
  const [oneTimeCreds, setOneTimeCreds] = useState<{
    fullName: string;
    loginId: string;
    employeeId: string;
    temporaryPassword: string;
    source?: 'provision' | 'reset';
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'loginId' | 'password' | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Personal
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('Female');
  const [residentialAddress, setResidentialAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');
  // Employment
  const [staffRole, setStaffRole] = useState<StaffRole>('registered_nurse');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>('active');
  const [preferredLocale, setPreferredLocale] = useState<Locale>('en');
  const [assignedShift, setAssignedShift] = useState('Morning (07:00 – 14:00 IST)');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactMobile, setEmergencyContactMobile] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
  // Professional
  const [qualification, setQualification] = useState('');
  const [qualificationInstitution, setQualificationInstitution] = useState('');
  const [qualificationCompletionYear, setQualificationCompletionYear] = useState('');
  const [professionalRegistrationNumber, setProfessionalRegistrationNumber] = useState('');
  const [registrationCouncil, setRegistrationCouncil] = useState('');
  const [registrationState, setRegistrationState] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('verified');

  const isNursingRole = staffRole === 'registered_nurse' || staffRole === 'senior_nurse';

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const res = await fetch(`${getApiBaseUrl()}/api/staff?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to load staff (${res.status})`);
      }
      const data = (await res.json()) as {
        items: StaffSummaryItem[];
        total: number;
        summary: typeof summary;
      };
      setStaff(data.items);
      setTotal(data.total);
      setSummary(data.summary);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load staff.');
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, searchQuery, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setFullName('');
    setDateOfBirth('');
    setMobileNumber('');
    setEmail('');
    setGender('Female');
    setResidentialAddress('');
    setCity('');
    setState('');
    setPinCode('');
    setStaffRole('registered_nurse');
    setJoiningDate(new Date().toISOString().slice(0, 10));
    setEmploymentStatus('active');
    setPreferredLocale('en');
    setAssignedShift('Morning (07:00 – 14:00 IST)');
    setEmergencyContactName('');
    setEmergencyContactMobile('');
    setEmergencyContactRelationship('');
    setQualification('');
    setQualificationInstitution('');
    setQualificationCompletionYear('');
    setProfessionalRegistrationNumber('');
    setRegistrationCouncil('');
    setRegistrationState('');
    setVerificationStatus('verified');
    setFormError(null);
  };

  const openCreate = () => {
    setEditTarget(null);
    resetForm();
    setCreateOpen(true);
  };

  const openDetailOrEdit = async (staffId: string, mode: 'view' | 'edit') => {
    setFormError(null);
    setAccountError(null);
    try {
      const token = await getAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/api/staff/${encodeURIComponent(staffId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to load staff details.');
      }
      const detail = (await res.json()) as StaffDetailItem;
      if (mode === 'view') {
        setViewTarget(detail);
      } else {
        setEditTarget(detail);
        setFullName(detail.fullName);
        setDateOfBirth(detail.dateOfBirth ?? '');
        setMobileNumber(detail.mobileNumber ?? '');
        setEmail(detail.email ?? '');
        setGender(detail.gender ?? 'Female');
        setResidentialAddress(detail.residentialAddress ?? '');
        setCity(detail.city ?? '');
        setState(detail.state ?? '');
        setPinCode(detail.pinCode ?? '');
        setStaffRole(detail.staffRole);
        setJoiningDate(detail.joiningDate);
        setEmploymentStatus(detail.employmentStatus);
        setPreferredLocale((detail.preferredLocale as Locale) ?? 'en');
        setAssignedShift(detail.assignedShift);
        setEmergencyContactName(detail.emergencyContactName ?? '');
        setEmergencyContactMobile(detail.emergencyContactMobile ?? '');
        setEmergencyContactRelationship(detail.emergencyContactRelationship ?? '');
        setQualification(detail.qualification ?? '');
        setQualificationInstitution(detail.qualificationInstitution ?? '');
        setQualificationCompletionYear(detail.qualificationCompletionYear ?? '');
        setProfessionalRegistrationNumber(detail.professionalRegistrationNumber ?? '');
        setRegistrationCouncil(detail.registrationCouncil ?? '');
        setRegistrationState(detail.registrationState ?? '');
        setVerificationStatus(detail.verificationStatus);
        setCreateOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load staff details.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Full Legal Name is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid Email Address.');
      return;
    }
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setFormError('PIN Code must be a 6-digit code.');
      return;
    }
    if (!/^\d{4}$/.test(qualificationCompletionYear.trim())) {
      setFormError('Qualification Completion Year must be a 4-digit year.');
      return;
    }
    if (
      isNursingRole &&
      (!professionalRegistrationNumber.trim() ||
        !registrationCouncil.trim() ||
        !registrationState.trim())
    ) {
      setFormError(
        'Registered Nurse and Senior Nurse roles require Professional Registration Number, Council, and State.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = await getAccessToken();
      const base = getApiBaseUrl();
      const payload = {
        fullName: fullName.trim(),
        dateOfBirth,
        mobileNumber: mobileNumber.trim(),
        email: email.trim().toLowerCase(),
        gender: gender.trim(),
        residentialAddress: residentialAddress.trim(),
        city: city.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        staffRole,
        joiningDate,
        employmentStatus,
        preferredLocale,
        assignedShift,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactMobile: emergencyContactMobile.trim(),
        emergencyContactRelationship: emergencyContactRelationship.trim(),
        qualification: qualification.trim(),
        qualificationInstitution: qualificationInstitution.trim(),
        qualificationCompletionYear: qualificationCompletionYear.trim(),
        professionalRegistrationNumber: isNursingRole
          ? professionalRegistrationNumber.trim()
          : undefined,
        registrationCouncil: isNursingRole ? registrationCouncil.trim() : undefined,
        registrationState: isNursingRole ? registrationState.trim() : undefined,
        verificationStatus,
      };

      const url = editTarget
        ? `${base}/api/staff/${encodeURIComponent(editTarget.id)}`
        : `${base}/api/staff`;
      const method = editTarget ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
        throw new Error(msg ?? 'Failed to save staff member.');
      }

      const saved = (await res.json()) as StaffDetailItem & { temporaryPassword?: string };
      setCreateOpen(false);
      setEditTarget(null);

      if (!editTarget && saved.temporaryPassword) {
        setOneTimeCreds({
          fullName: saved.fullName,
          loginId: saved.loginId,
          employeeId: saved.employeeId,
          temporaryPassword: saved.temporaryPassword,
        });
      } else {
        setSuccessMsg(`Updated staff profile for ${saved.fullName} (${saved.employeeId}).`);
      }

      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save staff member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (staffId: string, nextStatus: EmploymentStatus) => {
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      const res = await fetch(
        `${getApiBaseUrl()}/api/staff/${encodeURIComponent(staffId)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ employmentStatus: nextStatus }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to update staff status.');
      }
      setSuccessMsg(`Updated staff employment status to ${statusLabel(nextStatus)}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update staff status.');
    }
  };

  const copyValue = async (field: 'loginId' | 'password', value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-heading text-on-surface">Nurses &amp; Caregivers</h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Register nursing and caregiver staff, verify credentials, and provision NUR Login IDs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="compact"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
            Refresh
          </Button>
          <Button variant="primary" size="compact" onClick={openCreate}>
            <Plus className="w-3.5 h-3.5 mr-1.5" aria-hidden />
            Add Nurse / Caregiver
          </Button>
        </div>
      </div>

      <InformationalNotice
        title="Credential Security"
        description="Nurse Login IDs (NUR-XXXXXXXX) and temporary passwords are generated server-side and displayed once. Staff must change their password on first login."
      />

      {successMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-success/40 bg-success-container/40 px-4 py-2.5 text-xs text-on-success-container"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden />
            {successMsg}
          </span>
          <button
            type="button"
            className="underline font-medium"
            onClick={() => setSuccessMsg(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Staff', value: summary.totalStaff, color: 'text-primary' },
          { label: 'Active Staff', value: summary.activeStaff, color: 'text-success' },
          { label: 'Inactive Staff', value: summary.inactiveStaff, color: 'text-error' },
          { label: 'On Leave', value: summary.onLeaveStaff, color: 'text-warning' },
        ].map((card) => (
          <Card key={card.label} variant="elevated">
            <CardContent className="pt-4 pb-3">
              <p className={`text-2xl font-bold font-heading ${card.color}`}>{card.value}</p>
              <p className="text-xs text-on-surface-variant font-medium mt-0.5">{card.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card variant="elevated">
        <CardHeader className="flex flex-col gap-3 pb-3">
          <CardTitle className="text-base">Staff Directory</CardTitle>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden
              />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setPage(1);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search by name, Nurse Login ID, or Employee ID..."
                className="pl-9 w-full"
                aria-label="Search staff"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setPage(1);
                  setRoleFilter(e.target.value as 'all' | StaffRole);
                }}
                className="h-9 rounded-lg border border-outline bg-surface px-2.5 text-xs text-on-surface"
                aria-label="Filter by role"
              >
                <option value="all">All Roles</option>
                <option value="registered_nurse">Registered Nurse</option>
                <option value="senior_nurse">Senior Nurse</option>
                <option value="caregiver">Caregiver</option>
                <option value="nursing_assistant">Nursing Assistant</option>
              </select>
              {(['all', 'active', 'on_leave', 'inactive'] as const).map((s) => (
                <Button
                  key={s}
                  variant={statusFilter === s ? 'primary' : 'outline'}
                  size="compact"
                  onClick={() => {
                    setPage(1);
                    setStatusFilter(s);
                  }}
                >
                  {s === 'all' ? 'All' : statusLabel(s)}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingState label="Loading staff directory..." />
          ) : errorMsg ? (
            <ErrorState
              title="Unable to load staff"
              description={errorMsg}
              action={
                <Button variant="outline" size="compact" onClick={() => void loadData()}>
                  Retry
                </Button>
              }
            />
          ) : staff.length === 0 ? (
            <EmptyState
              title="No staff found"
              description="Register a nurse or caregiver or adjust your search and filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {[
                        'Employee / Login ID',
                        'Name',
                        'Job Role',
                        'Assigned Shift',
                        'Status',
                        'Actions',
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/50">
                    {staff.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 pr-4 font-mono text-xs">
                          <p className="text-on-surface">{m.employeeId}</p>
                          <p className="text-on-surface-variant">{m.loginId}</p>
                        </td>
                        <td className="py-3 pr-4 font-medium text-on-surface">{m.fullName}</td>
                        <td className="py-3 pr-4 text-xs text-on-surface-variant">
                          {roleLabel(m.staffRole)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-on-surface-variant">
                          {m.assignedShift}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={statusBadgeVariant(m.employmentStatus)}>
                            {statusLabel(m.employmentStatus)}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void openDetailOrEdit(m.id, 'view')}
                            >
                              <Eye className="w-3.5 h-3.5 mr-1" aria-hidden />
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void openDetailOrEdit(m.id, 'edit')}
                            >
                              <Edit3 className="w-3.5 h-3.5 mr-1" aria-hidden />
                              Edit
                            </Button>
                            {m.employmentStatus === 'active' ? (
                              <Button
                                variant="outline"
                                size="compact"
                                onClick={() => void handleStatusChange(m.id, 'inactive')}
                              >
                                <UserX className="w-3.5 h-3.5 mr-1" aria-hidden />
                                Deactivate
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="compact"
                                onClick={() => void handleStatusChange(m.id, 'active')}
                              >
                                <UserCheck className="w-3.5 h-3.5 mr-1" aria-hidden />
                                Activate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-4 text-xs text-on-surface-variant">
                <span>
                  Page {page} of {totalPages} ({total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="compact"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="compact"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Staff Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? `Edit Staff (${editTarget.employeeId})` : 'Add Nurse / Caregiver'}
            </DialogTitle>
            <DialogDescription>
              All fields are mandatory. Employee ID and NUR Login credentials are generated
              server-side.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-error/40 bg-error-container/40 px-3 py-2 text-xs text-error"
              >
                {formError}
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Personal Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="stf-name" label="Full Legal Name" required>
                  <Input
                    id="stf-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-dob" label="Date of Birth" required>
                  <Input
                    id="stf-dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-gender" label="Gender" required>
                  <select
                    id="stf-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="stf-mobile" label="Mobile Number" required>
                  <Input
                    id="stf-mobile"
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-email" label="Email Address" required>
                  <Input
                    id="stf-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FormField>
              </div>
              <FormField id="stf-addr" label="Complete Residential Address" required>
                <Input
                  id="stf-addr"
                  value={residentialAddress}
                  onChange={(e) => setResidentialAddress(e.target.value)}
                  required
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="stf-city" label="City" required>
                  <Input
                    id="stf-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-state" label="State" required>
                  <Input
                    id="stf-state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-pin" label="PIN Code" required>
                  <Input
                    id="stf-pin"
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    placeholder="6 digits"
                    required
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Employment Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="stf-role" label="Job Role" required>
                  <select
                    id="stf-role"
                    value={staffRole}
                    onChange={(e) => {
                      const next = e.target.value as StaffRole;
                      setStaffRole(next);
                      if (next === 'caregiver' || next === 'nursing_assistant') {
                        setVerificationStatus('not_applicable');
                      } else if (verificationStatus === 'not_applicable') {
                        setVerificationStatus('pending');
                      }
                    }}
                    className={SELECT_CLASS}
                  >
                    <option value="registered_nurse">Registered Nurse</option>
                    <option value="senior_nurse">Senior Nurse</option>
                    <option value="caregiver">Caregiver</option>
                    <option value="nursing_assistant">Nursing Assistant</option>
                  </select>
                </FormField>
                <FormField id="stf-join" label="Joining Date" required>
                  <Input
                    id="stf-join"
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-status" label="Employment Status" required>
                  <select
                    id="stf-status"
                    value={employmentStatus}
                    onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                    className={SELECT_CLASS}
                    disabled={Boolean(editTarget)}
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="stf-shift" label="Assigned Shift" required>
                  <select
                    id="stf-shift"
                    value={assignedShift}
                    onChange={(e) => setAssignedShift(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="Morning (07:00 – 14:00 IST)">Morning (07:00 – 14:00 IST)</option>
                    <option value="Afternoon (14:00 – 21:00 IST)">
                      Afternoon (14:00 – 21:00 IST)
                    </option>
                    <option value="Night (21:00 – 07:00 IST)">Night (21:00 – 07:00 IST)</option>
                  </select>
                </FormField>
                <FormField id="stf-locale" label="Preferred Language" required>
                  <select
                    id="stf-locale"
                    value={preferredLocale}
                    onChange={(e) => setPreferredLocale(e.target.value as Locale)}
                    className={SELECT_CLASS}
                  >
                    {SUPPORTED_LOCALES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc === 'en' ? 'English' : loc === 'hi' ? 'Hindi' : 'Kannada'}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="stf-ec-name" label="Emergency Contact Name" required>
                  <Input
                    id="stf-ec-name"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-ec-mobile" label="Emergency Contact Mobile" required>
                  <Input
                    id="stf-ec-mobile"
                    type="tel"
                    value={emergencyContactMobile}
                    onChange={(e) => setEmergencyContactMobile(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-ec-rel" label="Emergency Contact Relationship" required>
                  <Input
                    id="stf-ec-rel"
                    value={emergencyContactRelationship}
                    onChange={(e) => setEmergencyContactRelationship(e.target.value)}
                    required
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Professional Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="stf-qual" label="Highest Qualification" required>
                  <Input
                    id="stf-qual"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-qual-inst" label="Qualification Institution" required>
                  <Input
                    id="stf-qual-inst"
                    value={qualificationInstitution}
                    onChange={(e) => setQualificationInstitution(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="stf-qual-yr" label="Completion Year" required>
                  <Input
                    id="stf-qual-yr"
                    value={qualificationCompletionYear}
                    onChange={(e) => setQualificationCompletionYear(e.target.value)}
                    placeholder="YYYY"
                    required
                  />
                </FormField>
              </div>
              {isNursingRole && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField id="stf-reg-num" label="Professional Registration Number" required>
                    <Input
                      id="stf-reg-num"
                      value={professionalRegistrationNumber}
                      onChange={(e) => setProfessionalRegistrationNumber(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField id="stf-reg-council" label="Registration Council" required>
                    <Input
                      id="stf-reg-council"
                      value={registrationCouncil}
                      onChange={(e) => setRegistrationCouncil(e.target.value)}
                      required
                    />
                  </FormField>
                  <FormField id="stf-reg-state" label="Registration State" required>
                    <Input
                      id="stf-reg-state"
                      value={registrationState}
                      onChange={(e) => setRegistrationState(e.target.value)}
                      required
                    />
                  </FormField>
                </div>
              )}
              <FormField id="stf-ver" label="Verification Status" required>
                <select
                  id="stf-ver"
                  value={verificationStatus}
                  onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                  className={SELECT_CLASS}
                >
                  <option value="verified">Verified</option>
                  <option value="pending">Pending Verification</option>
                  <option value="rejected">Rejected</option>
                  {!isNursingRole && <option value="not_applicable">Not Applicable</option>}
                </select>
              </FormField>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting
                  ? 'Saving...'
                  : editTarget
                    ? 'Save Changes'
                    : 'Register & Provision Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-Time Credentials Modal */}
      <Dialog open={Boolean(oneTimeCreds)} onOpenChange={(o) => !o && setOneTimeCreds(null)}>
        <DialogContent className="max-w-md">
          {oneTimeCreds && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {oneTimeCreds.source === 'reset'
                    ? 'Temporary Password Reset'
                    : 'Staff Account Provisioned'}
                </DialogTitle>
                <DialogDescription>
                  Share these one-time credentials securely with {oneTimeCreds.fullName} (
                  {oneTimeCreds.employeeId}). The temporary password is shown once and must be
                  changed on first login.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-md border border-outline-variant p-3">
                  <div>
                    <p className="text-on-surface-variant">Nurse Login ID</p>
                    <p className="font-mono font-semibold text-sm text-on-surface">
                      {oneTimeCreds.loginId}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="compact"
                    onClick={() => void copyValue('loginId', oneTimeCreds.loginId)}
                  >
                    {copiedField === 'loginId' ? (
                      <Check className="w-3.5 h-3.5" aria-hidden />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden />
                    )}
                  </Button>
                </div>
                <div className="flex items-center justify-between rounded-md border border-outline-variant p-3">
                  <div>
                    <p className="text-on-surface-variant">Temporary Password — shown once</p>
                    <p className="font-mono font-semibold text-sm text-on-surface">
                      {oneTimeCreds.temporaryPassword}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="compact"
                    onClick={() => void copyValue('password', oneTimeCreds.temporaryPassword)}
                  >
                    {copiedField === 'password' ? (
                      <Check className="w-3.5 h-3.5" aria-hidden />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden />
                    )}
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button variant="primary" onClick={() => setOneTimeCreds(null)}>
                  Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* View Staff Detail Modal */}
      <Dialog
        open={Boolean(viewTarget)}
        onOpenChange={(o) => {
          if (!o) {
            setViewTarget(null);
            setAccountError(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {viewTarget && (
            <>
              <DialogHeader>
                <DialogTitle>{viewTarget.fullName}</DialogTitle>
                <DialogDescription>
                  Employee ID: <span className="font-mono">{viewTarget.employeeId}</span> · Login
                  ID: <span className="font-mono">{viewTarget.loginId}</span>
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-on-surface-variant">Job Role</p>
                    <p className="font-medium text-on-surface">{roleLabel(viewTarget.staffRole)}</p>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Employment Status</p>
                    <Badge variant={statusBadgeVariant(viewTarget.employmentStatus)}>
                      {statusLabel(viewTarget.employmentStatus)}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Mobile / Email</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.mobileNumber} · {viewTarget.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Qualification</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.qualification} ({viewTarget.qualificationInstitution},{' '}
                      {viewTarget.qualificationCompletionYear})
                    </p>
                  </div>
                  {viewTarget.professionalRegistrationNumber && (
                    <div className="col-span-2">
                      <p className="text-on-surface-variant">Professional Registration</p>
                      <p className="font-medium text-on-surface">
                        {viewTarget.professionalRegistrationNumber} · {viewTarget.registrationCouncil}{' '}
                        ({viewTarget.registrationState})
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 border-t border-outline-variant pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-on-surface">Nurse Login Account</p>
                    {viewTarget.hasLoginAccount ? (
                      <Badge variant={viewTarget.accountStatus === 'active' ? 'success' : 'neutral'}>
                        {viewTarget.accountStatus === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Not Provisioned</Badge>
                    )}
                  </div>

                  {viewTarget.hasLoginAccount ? (
                    <div className="rounded-md border border-outline-variant p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-on-surface-variant">Nurse Login ID</p>
                          <p className="font-mono font-semibold text-on-surface">
                            {viewTarget.loginId}
                          </p>
                        </div>
                        <div>
                          <p className="text-on-surface-variant">Password Setup</p>
                          <p className="font-medium text-on-surface">
                            {viewTarget.mustChangePassword
                              ? 'Pending first-login change'
                              : 'Configured'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="compact"
                          disabled={accountBusy}
                          onClick={async () => {
                            setAccountBusy(true);
                            setAccountError(null);
                            try {
                              const token = await getAccessToken();
                              const nextActive = viewTarget.accountStatus !== 'active';
                              const res = await fetch(
                                `${getApiBaseUrl()}/api/staff/${encodeURIComponent(viewTarget.id)}/account-status`,
                                {
                                  method: 'PATCH',
                                  headers: {
                                    'content-type': 'application/json',
                                    Authorization: `Bearer ${token}`,
                                  },
                                  body: JSON.stringify({ isActive: nextActive }),
                                },
                              );
                              if (!res.ok) {
                                const b = (await res.json().catch(() => ({}))) as { message?: string };
                                throw new Error(b.message ?? `Failed (${res.status})`);
                              }
                              await openDetailOrEdit(viewTarget.id, 'view');
                              await loadData();
                            } catch (err) {
                              setAccountError(
                                err instanceof Error ? err.message : 'Unable to update account status.',
                              );
                            } finally {
                              setAccountBusy(false);
                            }
                          }}
                        >
                          {viewTarget.accountStatus === 'active'
                            ? 'Deactivate Account'
                            : 'Activate Account'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="compact"
                          disabled={accountBusy}
                          onClick={async () => {
                            setAccountBusy(true);
                            setAccountError(null);
                            try {
                              const token = await getAccessToken();
                              const res = await fetch(
                                `${getApiBaseUrl()}/api/staff/${encodeURIComponent(viewTarget.id)}/reset-password`,
                                {
                                  method: 'POST',
                                  cache: 'no-store',
                                  headers: { Authorization: `Bearer ${token}` },
                                },
                              );
                              const b = (await res.json().catch(() => ({}))) as {
                                loginId?: string;
                                temporaryPassword?: string;
                                message?: string;
                              };
                              if (!res.ok) {
                                throw new Error(b.message ?? `Failed (${res.status})`);
                              }
                              if (b.temporaryPassword) {
                                setOneTimeCreds({
                                  fullName: viewTarget.fullName,
                                  employeeId: viewTarget.employeeId,
                                  loginId: b.loginId ?? viewTarget.loginId,
                                  temporaryPassword: b.temporaryPassword,
                                  source: 'reset',
                                });
                                setCopiedField(null);
                              }
                              await openDetailOrEdit(viewTarget.id, 'view');
                            } catch (err) {
                              setAccountError(
                                err instanceof Error ? err.message : 'Unable to reset password.',
                              );
                            } finally {
                              setAccountBusy(false);
                            }
                          }}
                        >
                          Reset Temporary Password
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-outline-variant p-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-on-surface-variant">
                        No nurse login account exists for this staff member yet.
                      </p>
                      <Button
                        type="button"
                        variant="primary"
                        size="compact"
                        disabled={accountBusy}
                        onClick={async () => {
                          setAccountBusy(true);
                          setAccountError(null);
                          try {
                            const token = await getAccessToken();
                            const res = await fetch(
                              `${getApiBaseUrl()}/api/staff/${encodeURIComponent(viewTarget.id)}/provision-account`,
                              {
                                method: 'POST',
                                cache: 'no-store',
                                headers: { Authorization: `Bearer ${token}` },
                              },
                            );
                            const b = (await res.json().catch(() => ({}))) as {
                              loginId?: string;
                              temporaryPassword?: string;
                              message?: string;
                            };
                            if (!res.ok) {
                              throw new Error(b.message ?? `Failed (${res.status})`);
                            }
                            if (b.loginId && b.temporaryPassword) {
                              setOneTimeCreds({
                                fullName: viewTarget.fullName,
                                employeeId: viewTarget.employeeId,
                                loginId: b.loginId,
                                temporaryPassword: b.temporaryPassword,
                                source: 'provision',
                              });
                              setCopiedField(null);
                            }
                            await openDetailOrEdit(viewTarget.id, 'view');
                            await loadData();
                          } catch (err) {
                            setAccountError(
                              err instanceof Error ? err.message : 'Unable to create login account.',
                            );
                          } finally {
                            setAccountBusy(false);
                          }
                        }}
                      >
                        {accountBusy ? 'Creating...' : 'Create Login Account'}
                      </Button>
                    </div>
                  )}

                  {accountError && <p className="text-xs text-error">{accountError}</p>}
                </div>

                <div className="space-y-2 border-t border-outline-variant pt-3">
                  <p className="font-semibold text-on-surface">Assigned Shifts</p>
                  {viewTarget.shifts.length === 0 ? (
                    <p className="text-on-surface-variant">No shift assignments recorded.</p>
                  ) : (
                    viewTarget.shifts.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-md border border-outline-variant p-2.5"
                      >
                        <span className="font-medium text-on-surface">{s.shiftLabel}</span>
                        <Badge variant={s.status === 'active' ? 'success' : 'neutral'}>
                          {s.status}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
