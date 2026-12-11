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
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserX,
} from 'lucide-react';

type PatientStatus = 'pending_registration' | 'active' | 'inactive' | 'discharged';
type AuthorizationStatus =
  | 'patient_consented'
  | 'representative_authorized'
  | 'pending'
  | 'revoked';
type AuthorizationType =
  | 'self_consent'
  | 'legal_guardian'
  | 'power_of_attorney'
  | 'court_appointed'
  | 'next_of_kin_documented';

interface PatientSummaryItem {
  healthId: string;
  maskedHealthId: string;
  orgId: string;
  fullLegalName: string;
  preferredName: string;
  patientStatus: PatientStatus;
  admissionDate: string;
  roomNumber: string;
  bedNumber: string;
  preferredLocale: string;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  authorizationStatus: AuthorizationStatus | null;
  createdAt: string;
}

interface PatientDetailItem extends PatientSummaryItem {
  dateOfBirth: string | null;
  gender: string | null;
  mobileNumber: string | null;
  email: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  emergencyContactName: string | null;
  emergencyContactMobile: string | null;
  emergencyContactRelationship: string | null;
  accessibilityRequirements: string;
  hasLoginAccount: boolean;
  loginId: string | null;
  accountStatus: 'active' | 'inactive' | null;
  mustChangePassword: boolean | null;
  authorizations: Array<{
    id: string;
    authorizationStatus: AuthorizationStatus;
    authorizationType: AuthorizationType;
    authorizedRepresentativeName: string | null;
    representativeRelationship: string | null;
    representativeContact: string | null;
    authorizationRecordReference: string;
    recordedAt: string;
  }>;
}

interface StaffOption {
  id: string;
  fullName: string;
  employeeId: string;
  staffRole: string;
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

function statusBadgeVariant(status: PatientStatus): 'success' | 'warning' | 'neutral' | 'error' {
  if (status === 'active') return 'success';
  if (status === 'pending_registration') return 'warning';
  if (status === 'discharged') return 'neutral';
  return 'error';
}

function statusLabel(status: PatientStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'pending_registration':
      return 'Pending Registration';
    case 'discharged':
      return 'Discharged';
    case 'inactive':
      return 'Inactive';
  }
}

export function OrgPatientsView() {
  const [patients, setPatients] = useState<PatientSummaryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({
    totalPatients: 0,
    activeResidents: 0,
    inactiveResidents: 0,
    pendingRegistration: 0,
  });
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PatientStatus>('all');
  const [page, setPage] = useState(1);

  // Add / Edit modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PatientDetailItem | null>(null);
  const [viewTarget, setViewTarget] = useState<PatientDetailItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Mandatory Patient Form Fields
  const [fullLegalName, setFullLegalName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('Female');
  const [preferredName, setPreferredName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [residentialAddress, setResidentialAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactMobile, setEmergencyContactMobile] = useState('');
  const [emergencyContactRelationship, setEmergencyContactRelationship] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().slice(0, 10));
  const [roomNumber, setRoomNumber] = useState('');
  const [bedNumber, setBedNumber] = useState('');
  const [preferredLocale, setPreferredLocale] = useState<Locale>('en');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [accessibilityRequirements, setAccessibilityRequirements] = useState('');
  const [authorizationStatus, setAuthorizationStatus] =
    useState<AuthorizationStatus>('patient_consented');
  const [authorizationType, setAuthorizationType] = useState<AuthorizationType>('self_consent');
  const [authorizedRepresentativeName, setAuthorizedRepresentativeName] = useState('');
  const [representativeRelationship, setRepresentativeRelationship] = useState('');
  const [representativeContact, setRepresentativeContact] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [issuedCredentials, setIssuedCredentials] = useState<{
    loginId: string;
    temporaryPassword: string;
    source: 'provision' | 'reset';
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'loginId' | 'password' | null>(null);

  useEffect(() => {
    return () => {
      setIssuedCredentials(null);
      setCopiedField(null);
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      const base = getApiBaseUrl();
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);

      const [patRes, staffRes] = await Promise.all([
        fetch(`${base}/api/patients?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${base}/api/staff?status=active&pageSize=50`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (!patRes.ok) {
        const body = (await patRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Failed to load patients (${patRes.status})`);
      }
      const patData = (await patRes.json()) as {
        items: PatientSummaryItem[];
        total: number;
        summary: typeof summary;
      };
      setPatients(patData.items);
      setTotal(patData.total);
      setSummary(patData.summary);

      if (staffRes.ok) {
        const staffData = (await staffRes.json()) as { items: StaffOption[] };
        setStaffOptions(staffData.items);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load patients.');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setFullLegalName('');
    setDateOfBirth('');
    setGender('Female');
    setPreferredName('');
    setMobileNumber('');
    setEmail('');
    setResidentialAddress('');
    setCity('');
    setState('');
    setPinCode('');
    setEmergencyContactName('');
    setEmergencyContactMobile('');
    setEmergencyContactRelationship('');
    setAdmissionDate(new Date().toISOString().slice(0, 10));
    setRoomNumber('');
    setBedNumber('');
    setPreferredLocale('en');
    setAssignedStaffId(staffOptions[0]?.id ?? '');
    setAccessibilityRequirements('');
    setAuthorizationStatus('patient_consented');
    setAuthorizationType('self_consent');
    setAuthorizedRepresentativeName('');
    setRepresentativeRelationship('');
    setRepresentativeContact('');
    setFormError(null);
  };

  const openCreate = () => {
    setEditTarget(null);
    resetForm();
    setCreateOpen(true);
  };

  const openDetailOrEdit = async (healthId: string, mode: 'view' | 'edit') => {
    setFormError(null);
    setAccountError(null);
    try {
      const token = await getAccessToken();
      const res = await fetch(`${getApiBaseUrl()}/api/patients/${encodeURIComponent(healthId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to load patient details.');
      }
      const detail = (await res.json()) as PatientDetailItem;
      if (mode === 'view') {
        setViewTarget(detail);
      } else {
        setEditTarget(detail);
        setFullLegalName(detail.fullLegalName);
        setDateOfBirth(detail.dateOfBirth ?? '');
        setGender(detail.gender ?? 'Female');
        setPreferredName(detail.preferredName);
        setMobileNumber(detail.mobileNumber ?? '');
        setEmail(detail.email ?? '');
        setResidentialAddress(detail.residentialAddress ?? '');
        setCity(detail.city ?? '');
        setState(detail.state ?? '');
        setPinCode(detail.pinCode ?? '');
        setEmergencyContactName(detail.emergencyContactName ?? '');
        setEmergencyContactMobile(detail.emergencyContactMobile ?? '');
        setEmergencyContactRelationship(detail.emergencyContactRelationship ?? '');
        setAdmissionDate(detail.admissionDate);
        setRoomNumber(detail.roomNumber);
        setBedNumber(detail.bedNumber);
        setPreferredLocale((detail.preferredLocale as Locale) ?? 'en');
        setAssignedStaffId(detail.assignedStaffId ?? staffOptions[0]?.id ?? '');
        setAccessibilityRequirements(detail.accessibilityRequirements);
        const latestAuth = detail.authorizations[0];
        setAuthorizationStatus(latestAuth?.authorizationStatus ?? 'patient_consented');
        setAuthorizationType(latestAuth?.authorizationType ?? 'self_consent');
        setAuthorizedRepresentativeName(latestAuth?.authorizedRepresentativeName ?? '');
        setRepresentativeRelationship(latestAuth?.representativeRelationship ?? '');
        setRepresentativeContact(latestAuth?.representativeContact ?? '');
        setCreateOpen(true);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load patient details.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullLegalName.trim().length < 2 || preferredName.trim().length < 1) {
      setFormError('Full Legal Name and Preferred Name are required.');
      return;
    }
    if (!dateOfBirth || !admissionDate) {
      setFormError('Date of Birth and Admission Date are required.');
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
    if (!assignedStaffId) {
      setFormError('Please assign an active Nurse or Caregiver.');
      return;
    }
    if (
      authorizationStatus === 'representative_authorized' &&
      authorizationType === 'self_consent'
    ) {
      setFormError(
        'Representative authorization requires a legal representative Authorization Type (not self_consent).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = await getAccessToken();
      const base = getApiBaseUrl();
      const payload = {
        fullLegalName: fullLegalName.trim(),
        dateOfBirth,
        gender: gender.trim(),
        preferredName: preferredName.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim().toLowerCase(),
        residentialAddress: residentialAddress.trim(),
        city: city.trim(),
        state: state.trim(),
        pinCode: pinCode.trim(),
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactMobile: emergencyContactMobile.trim(),
        emergencyContactRelationship: emergencyContactRelationship.trim(),
        admissionDate,
        roomNumber: roomNumber.trim(),
        bedNumber: bedNumber.trim(),
        preferredLocale,
        assignedStaffId,
        accessibilityRequirements: accessibilityRequirements.trim(),
        authorizationStatus,
        authorizedRepresentativeName: authorizedRepresentativeName.trim(),
        representativeRelationship: representativeRelationship.trim(),
        representativeContact: representativeContact.trim(),
        authorizationType,
      };

      const url = editTarget
        ? `${base}/api/patients/${encodeURIComponent(editTarget.healthId)}`
        : `${base}/api/patients`;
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
        throw new Error(msg ?? 'Failed to save patient record.');
      }

      const saved = (await res.json()) as PatientDetailItem;
      setCreateOpen(false);
      setEditTarget(null);
      setSuccessMsg(
        editTarget
          ? `Updated patient ${saved.fullLegalName} (${saved.healthId}).`
          : `Registered patient ${saved.fullLegalName} with Health ID ${saved.healthId}.`,
      );
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save patient record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (healthId: string, patientStatus: PatientStatus) => {
    setErrorMsg(null);
    try {
      const token = await getAccessToken();
      const res = await fetch(
        `${getApiBaseUrl()}/api/patients/${encodeURIComponent(healthId)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ patientStatus }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Failed to update patient status.');
      }
      setSuccessMsg(`Updated ${healthId} status to ${statusLabel(patientStatus)}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update patient status.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-heading text-on-surface">Patients / Residents</h2>
          <p className="text-sm text-on-surface-variant mt-0.5">
            Register residents with Identity Vault PII encryption, Health ID assignment, and
            documented consent.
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
            Add Patient
          </Button>
        </div>
      </div>

      <InformationalNotice
        title="Privacy & Consent Isolation"
        description="Patient contact PII and authorized representative records are stored encrypted in the Identity Vault. Emergency contacts do not automatically create Family Login accounts."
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
          { label: 'Total Patients', value: summary.totalPatients, color: 'text-primary' },
          { label: 'Active Residents', value: summary.activeResidents, color: 'text-success' },
          { label: 'Inactive Residents', value: summary.inactiveResidents, color: 'text-error' },
          {
            label: 'Pending Registration',
            value: summary.pendingRegistration,
            color: 'text-warning',
          },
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
          <CardTitle className="text-base">Patient Directory</CardTitle>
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
                placeholder="Search by patient name or Health ID..."
                className="pl-9 w-full"
                aria-label="Search patients"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ['all', 'active', 'pending_registration', 'inactive', 'discharged'] as const
              ).map((s) => (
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
            <LoadingState label="Loading patients..." />
          ) : errorMsg ? (
            <ErrorState
              title="Unable to load patients"
              description={errorMsg}
              action={
                <Button variant="outline" size="compact" onClick={() => void loadData()}>
                  Retry
                </Button>
              }
            />
          ) : patients.length === 0 ? (
            <EmptyState
              title="No patients found"
              description="Register a patient or adjust your search and status filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant">
                      {[
                        'Health ID',
                        'Patient Name',
                        'Room / Bed',
                        'Assigned Caregiver',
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
                    {patients.map((p) => (
                      <tr key={p.healthId}>
                        <td className="py-3 pr-4 font-mono text-xs text-on-surface">
                          {p.healthId}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-on-surface">{p.fullLegalName}</p>
                          <p className="text-xs text-on-surface-variant">
                            Prefers: {p.preferredName}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-on-surface-variant">
                          Room {p.roomNumber} · Bed {p.bedNumber}
                        </td>
                        <td className="py-3 pr-4 text-xs text-on-surface-variant">
                          {p.assignedStaffName ?? 'Unassigned'}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={statusBadgeVariant(p.patientStatus)}>
                            {statusLabel(p.patientStatus)}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void openDetailOrEdit(p.healthId, 'view')}
                            >
                              <Eye className="w-3.5 h-3.5 mr-1" aria-hidden />
                              View
                            </Button>
                            <Button
                              variant="outline"
                              size="compact"
                              onClick={() => void openDetailOrEdit(p.healthId, 'edit')}
                            >
                              <Edit3 className="w-3.5 h-3.5 mr-1" aria-hidden />
                              Edit
                            </Button>
                            {p.patientStatus === 'active' ? (
                              <>
                                <Button
                                  variant="outline"
                                  size="compact"
                                  onClick={() => void handleStatusChange(p.healthId, 'inactive')}
                                >
                                  <UserX className="w-3.5 h-3.5 mr-1" aria-hidden />
                                  Deactivate
                                </Button>
                                <Button
                                  variant="outline"
                                  size="compact"
                                  onClick={() => void handleStatusChange(p.healthId, 'discharged')}
                                >
                                  <UserMinus className="w-3.5 h-3.5 mr-1" aria-hidden />
                                  Discharge
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="outline"
                                size="compact"
                                onClick={() => void handleStatusChange(p.healthId, 'active')}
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

      {/* Add / Edit Patient Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? `Edit Patient (${editTarget.healthId})` : 'Register New Patient'}
            </DialogTitle>
            <DialogDescription>
              All fields are mandatory. Health IDs are generated server-side and patient login
              accounts are not auto-created.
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
                Identity Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="pat-legal-name" label="Full Legal Name" required>
                  <Input
                    id="pat-legal-name"
                    value={fullLegalName}
                    onChange={(e) => setFullLegalName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-pref-name" label="Preferred Name" required>
                  <Input
                    id="pat-pref-name"
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-dob" label="Date of Birth" required>
                  <Input
                    id="pat-dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-gender" label="Gender" required>
                  <select
                    id="pat-gender"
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
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="pat-mobile" label="Mobile Number" required>
                  <Input
                    id="pat-mobile"
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-email" label="Email Address" required>
                  <Input
                    id="pat-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </FormField>
              </div>
              <FormField id="pat-addr" label="Complete Residential Address" required>
                <Input
                  id="pat-addr"
                  value={residentialAddress}
                  onChange={(e) => setResidentialAddress(e.target.value)}
                  required
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="pat-city" label="City" required>
                  <Input
                    id="pat-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-state" label="State" required>
                  <Input
                    id="pat-state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-pin" label="PIN Code" required>
                  <Input
                    id="pat-pin"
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
                Emergency Contact
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="pat-ec-name" label="Emergency Contact Full Name" required>
                  <Input
                    id="pat-ec-name"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-ec-mobile" label="Emergency Contact Mobile Number" required>
                  <Input
                    id="pat-ec-mobile"
                    type="tel"
                    value={emergencyContactMobile}
                    onChange={(e) => setEmergencyContactMobile(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-ec-rel" label="Relationship with Patient" required>
                  <Input
                    id="pat-ec-rel"
                    value={emergencyContactRelationship}
                    onChange={(e) => setEmergencyContactRelationship(e.target.value)}
                    required
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Facility &amp; Care Coordination
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <FormField id="pat-admit" label="Admission Date" required>
                  <Input
                    id="pat-admit"
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-room" label="Room Number" required>
                  <Input
                    id="pat-room"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-bed" label="Bed Number" required>
                  <Input
                    id="pat-bed"
                    value={bedNumber}
                    onChange={(e) => setBedNumber(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-locale" label="Preferred Language" required>
                  <select
                    id="pat-locale"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="pat-staff" label="Assigned Nurse / Caregiver" required>
                  <select
                    id="pat-staff"
                    value={assignedStaffId}
                    onChange={(e) => setAssignedStaffId(e.target.value)}
                    className={SELECT_CLASS}
                    required
                  >
                    <option value="">Select active staff...</option>
                    {staffOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.employeeId})
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  id="pat-access"
                  label="Accessibility & Assistance Requirements"
                  required
                >
                  <Input
                    id="pat-access"
                    value={accessibilityRequirements}
                    onChange={(e) => setAccessibilityRequirements(e.target.value)}
                    placeholder="e.g. Wheelchair assistance, low-vision label"
                    required
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Consent &amp; Authorization
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FormField id="pat-auth-status" label="Consent / Authorization Status" required>
                  <select
                    id="pat-auth-status"
                    value={authorizationStatus}
                    onChange={(e) =>
                      setAuthorizationStatus(e.target.value as AuthorizationStatus)
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="patient_consented">Patient Consented</option>
                    <option value="representative_authorized">
                      Legally Authorized Representative
                    </option>
                    <option value="pending">Pending Documentation</option>
                  </select>
                </FormField>
                <FormField id="pat-auth-type" label="Authorization Type" required>
                  <select
                    id="pat-auth-type"
                    value={authorizationType}
                    onChange={(e) => setAuthorizationType(e.target.value as AuthorizationType)}
                    className={SELECT_CLASS}
                  >
                    <option value="self_consent">Self Consent</option>
                    <option value="legal_guardian">Legal Guardian</option>
                    <option value="power_of_attorney">Power of Attorney</option>
                    <option value="court_appointed">Court Appointed Representative</option>
                    <option value="next_of_kin_documented">Next of Kin (Documented)</option>
                  </select>
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField id="pat-rep-name" label="Authorized Representative Name" required>
                  <Input
                    id="pat-rep-name"
                    value={authorizedRepresentativeName}
                    onChange={(e) => setAuthorizedRepresentativeName(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-rep-rel" label="Representative Relationship" required>
                  <Input
                    id="pat-rep-rel"
                    value={representativeRelationship}
                    onChange={(e) => setRepresentativeRelationship(e.target.value)}
                    required
                  />
                </FormField>
                <FormField id="pat-rep-contact" label="Representative Contact Number" required>
                  <Input
                    id="pat-rep-contact"
                    type="tel"
                    value={representativeContact}
                    onChange={(e) => setRepresentativeContact(e.target.value)}
                    required
                  />
                </FormField>
              </div>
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
                    : 'Register Patient'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Patient Detail Modal */}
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
                <DialogTitle>{viewTarget.fullLegalName}</DialogTitle>
                <DialogDescription>
                  Health ID: <span className="font-mono">{viewTarget.healthId}</span> · Room{' '}
                  {viewTarget.roomNumber} / Bed {viewTarget.bedNumber}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-on-surface-variant">Preferred Name</p>
                    <p className="font-medium text-on-surface">{viewTarget.preferredName}</p>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Status</p>
                    <Badge variant={statusBadgeVariant(viewTarget.patientStatus)}>
                      {statusLabel(viewTarget.patientStatus)}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Mobile / Email</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.mobileNumber} · {viewTarget.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-on-surface-variant">Assigned Caregiver</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.assignedStaffName ?? 'Unassigned'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-on-surface-variant">Address</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.residentialAddress}, {viewTarget.city}, {viewTarget.state}{' '}
                      {viewTarget.pinCode}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-on-surface-variant">Emergency Contact</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.emergencyContactName} ({viewTarget.emergencyContactRelationship}) ·{' '}
                      {viewTarget.emergencyContactMobile}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-on-surface-variant">Accessibility Requirements</p>
                    <p className="font-medium text-on-surface">
                      {viewTarget.accessibilityRequirements}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-outline-variant pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-on-surface">
                      Patient / Family Login Account
                    </p>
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
                          <p className="text-on-surface-variant">Patient Login ID</p>
                          <p className="font-mono font-semibold text-on-surface">
                            {viewTarget.loginId ?? '—'}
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
                                `${getApiBaseUrl()}/api/patients/${encodeURIComponent(viewTarget.healthId)}/account-status`,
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
                              await openDetailOrEdit(viewTarget.healthId, 'view');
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
                                `${getApiBaseUrl()}/api/patients/${encodeURIComponent(viewTarget.healthId)}/reset-password`,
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
                                setIssuedCredentials({
                                  loginId: b.loginId ?? viewTarget.loginId ?? '',
                                  temporaryPassword: b.temporaryPassword,
                                  source: 'reset',
                                });
                                setCopiedField(null);
                              }
                              await openDetailOrEdit(viewTarget.healthId, 'view');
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
                        No Patient/Family login account exists for this resident yet.
                      </p>
                      <Button
                        type="button"
                        variant="primary"
                        size="compact"
                        disabled={accountBusy || viewTarget.patientStatus === 'discharged'}
                        onClick={async () => {
                          setAccountBusy(true);
                          setAccountError(null);
                          try {
                            const token = await getAccessToken();
                            const res = await fetch(
                              `${getApiBaseUrl()}/api/patients/${encodeURIComponent(viewTarget.healthId)}/provision-account`,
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
                              setIssuedCredentials({
                                loginId: b.loginId,
                                temporaryPassword: b.temporaryPassword,
                                source: 'provision',
                              });
                              setCopiedField(null);
                            }
                            await openDetailOrEdit(viewTarget.healthId, 'view');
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
                  <p className="font-semibold text-on-surface">
                    Authorization &amp; Consent History (Append-Only)
                  </p>
                  {viewTarget.authorizations.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-md border border-outline-variant p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-on-surface">
                          {a.authorizationStatus} ({a.authorizationType})
                        </span>
                        <span className="font-mono text-on-surface-variant">
                          {a.authorizationRecordReference}
                        </span>
                      </div>
                      <p className="text-on-surface-variant">
                        Representative: {a.authorizedRepresentativeName} (
                        {a.representativeRelationship}) · {a.representativeContact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* One-Time Temporary Credentials Confirmation Dialog */}
      <Dialog
        open={Boolean(issuedCredentials)}
        onOpenChange={(o) => {
          if (!o) {
            setIssuedCredentials(null);
            setCopiedField(null);
          }
        }}
      >
        <DialogContent className="max-w-md">
          {issuedCredentials && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {issuedCredentials.source === 'provision'
                    ? 'Patient Login Account Created'
                    : 'Temporary Password Reset'}
                </DialogTitle>
                <DialogDescription>
                  Temporary Password — shown once. Share these credentials securely with the
                  patient or authorized family member.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs">
                <div className="rounded-md border border-outline-variant p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-on-surface-variant">Patient Login ID</p>
                      <p className="font-mono font-semibold text-sm text-on-surface">
                        {issuedCredentials.loginId}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="compact"
                      onClick={async () => {
                        await navigator.clipboard.writeText(issuedCredentials.loginId);
                        setCopiedField('loginId');
                      }}
                    >
                      {copiedField === 'loginId' ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-2">
                    <div>
                      <p className="text-on-surface-variant">Temporary Password — shown once</p>
                      <p className="font-mono font-semibold text-sm text-on-surface">
                        {issuedCredentials.temporaryPassword}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="compact"
                      onClick={async () => {
                        await navigator.clipboard.writeText(issuedCredentials.temporaryPassword);
                        setCopiedField('password');
                      }}
                    >
                      {copiedField === 'password' ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                </div>
                <p className="text-on-surface-variant leading-relaxed">
                  The patient must change this temporary password after first login. Once you close
                  this dialog, the temporary password is cleared and cannot be retrieved again.
                </p>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    setIssuedCredentials(null);
                    setCopiedField(null);
                  }}
                >
                  Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
