'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import {
  Button,
  Card,
  CardContent,
  Badge,
  StatusBadge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  InformationalNotice,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@caredose/ui';
import { ThemeToggle } from '@/components/appearance-controls';
import {
  ChevronLeft,
  CheckCircle,
  Clock,
  Users,
  AlertTriangle,
  Bell,
  Home,
  FileText,
} from 'lucide-react';

type DoseStatus = 'due' | 'upcoming' | 'overdue' | 'administered' | 'refused';

interface DoseItem {
  id: string;
  residentName: string;
  room: string;
  medication: string;
  dose: string;
  scheduledTime: string;
  status: DoseStatus;
}

const MOCK_DOSES: DoseItem[] = [
  {
    id: '1',
    residentName: 'Kavitha Deshmukh',
    room: '204',
    medication: 'Metformin',
    dose: '500mg',
    scheduledTime: '13:00',
    status: 'overdue',
  },
  {
    id: '2',
    residentName: 'Ramaiah Hegde',
    room: '107',
    medication: 'Amlodipine',
    dose: '5mg',
    scheduledTime: '13:00',
    status: 'due',
  },
  {
    id: '3',
    residentName: 'Sumathi Krishnan',
    room: '312',
    medication: 'Atorvastatin',
    dose: '10mg',
    scheduledTime: '13:30',
    status: 'due',
  },
  {
    id: '4',
    residentName: 'Gopal Mukherjee',
    room: '215',
    medication: 'Aspirin',
    dose: '75mg',
    scheduledTime: '08:00',
    status: 'administered',
  },
  {
    id: '5',
    residentName: 'Leela Nair',
    room: '108',
    medication: 'Paracetamol',
    dose: '500mg',
    scheduledTime: '14:00',
    status: 'upcoming',
  },
  {
    id: '6',
    residentName: 'Priya Reddy',
    room: '301',
    medication: 'Pantoprazole',
    dose: '40mg',
    scheduledTime: '09:00',
    status: 'refused',
  },
];

function DoseCard({ dose, onRecord }: { dose: DoseItem; onRecord: (id: string) => void }) {
  return (
    <Card variant={dose.status === 'overdue' ? 'featured' : 'elevated'}>
      <CardContent className="py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <p className="font-semibold text-sm text-on-surface truncate">{dose.residentName}</p>
              <Badge variant="neutral" className="shrink-0 text-xs">
                Rm {dose.room}
              </Badge>
            </div>
            <p className="text-sm text-on-surface-variant">
              {dose.medication} <span className="font-mono">{dose.dose}</span>
            </p>
            <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3" aria-hidden />
              <span className="font-mono">{dose.scheduledTime} IST</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <StatusBadge status={dose.status} />
            {(dose.status === 'due' || dose.status === 'overdue') && (
              <Button
                variant="primary"
                size="compact"
                onClick={() => onRecord(dose.id)}
                leadingIcon={<CheckCircle className="w-3.5 h-3.5" />}
              >
                Record
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function NurseShellPage() {
  const [doses, setDoses] = useState<DoseItem[]>(MOCK_DOSES);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('mar');

  const pendingDose = doses.find((d) => d.id === confirmId);

  const handleRecord = (id: string) => setConfirmId(id);
  const handleConfirm = () => {
    if (confirmId) {
      setDoses((prev) =>
        prev.map((d) => (d.id === confirmId ? { ...d, status: 'administered' as const } : d)),
      );
    }
    setConfirmId(null);
  };

  const overdueDoses = doses.filter((d) => d.status === 'overdue');
  const dueDoses = doses.filter((d) => d.status === 'due');
  const upcomingDoses = doses.filter((d) => d.status === 'upcoming');
  const doneDoses = doses.filter((d) => d.status === 'administered' || d.status === 'refused');

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="sticky top-0 z-40 bg-primary text-on-primary px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <Link
              href="/shells/auth"
              className="p-2 rounded-sm hover:bg-on-primary/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Back"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <span className="font-semibold">Medication Administration Record</span>
          </div>
          <div className="flex items-center gap-2">
            {overdueDoses.length > 0 && (
              <span className="bg-error text-on-error text-xs font-bold px-2 py-0.5 rounded-full">
                {overdueDoses.length} overdue
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
        <p className="text-xs opacity-75 pl-12">
          Nurse Priya Sharma · Shanti Nilaya, Bengaluru · Morning Shift
        </p>
      </header>

      <div className="bg-surface-container border-b border-outline-variant">
        <div className="max-w-md mx-auto px-4 py-2 grid grid-cols-4 gap-2 text-center">
          {[
            { label: 'Overdue', count: overdueDoses.length, color: 'text-error' },
            { label: 'Due', count: dueDoses.length, color: 'text-warning' },
            { label: 'Upcoming', count: upcomingDoses.length, color: 'text-on-surface-variant' },
            { label: 'Done', count: doneDoses.length, color: 'text-success' },
          ].map((kpi) => (
            <div key={kpi.label}>
              <p className={`text-lg font-bold font-heading ${kpi.color}`}>{kpi.count}</p>
              <p className="text-xs text-on-surface-variant">{kpi.label}</p>
            </div>
          ))}
        </div>
      </div>

      <main className="flex-1 max-w-md mx-auto w-full px-4 py-4 pb-24">
        <InformationalNotice compact />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="w-full">
            <TabsTrigger value="mar" className="flex-1">
              MAR Log
            </TabsTrigger>
            <TabsTrigger value="residents" className="flex-1">
              Residents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mar" className="space-y-3 mt-3">
            {overdueDoses.length > 0 && (
              <div className="flex items-center gap-2 p-3 bg-error/10 border border-error/30 rounded-md">
                <AlertTriangle className="w-4 h-4 text-error shrink-0" aria-hidden />
                <p className="text-xs text-error font-medium">
                  {overdueDoses.length} dose(s) overdue — please review immediately.
                </p>
              </div>
            )}
            {doses
              .filter((d) => d.status !== 'administered' && d.status !== 'refused')
              .sort((a, b) => {
                const order: Record<string, number> = { overdue: 0, due: 1, upcoming: 2 };
                return (order[a.status] ?? 9) - (order[b.status] ?? 9);
              })
              .map((dose) => (
                <DoseCard key={dose.id} dose={dose} onRecord={handleRecord} />
              ))}
            {doneDoses.length > 0 && (
              <>
                <p className="text-xs font-medium text-on-surface-variant uppercase tracking-wide mt-4">
                  Completed
                </p>
                {doneDoses.map((dose) => (
                  <DoseCard key={dose.id} dose={dose} onRecord={handleRecord} />
                ))}
              </>
            )}
          </TabsContent>

          <TabsContent value="residents" className="mt-3">
            <Card variant="tonal">
              <CardContent className="py-6 text-center">
                <Users className="w-8 h-8 text-on-surface-variant mx-auto mb-2" aria-hidden />
                <p className="text-sm text-on-surface-variant">
                  Full resident list available after Phase 2 integration.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={Boolean(confirmId)} onOpenChange={(open) => !open && setConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Administration</DialogTitle>
            <DialogDescription>
              Record administration of{' '}
              <strong>
                {pendingDose?.medication} {pendingDose?.dose}
              </strong>{' '}
              for{' '}
              <strong>
                {pendingDose?.residentName} (Room {pendingDose?.room})
              </strong>
              ?
              <br />
              <span className="text-xs">
                Scheduled: <span className="font-mono">{pendingDose?.scheduledTime} IST</span>
              </span>
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button
              variant="primary"
              onClick={handleConfirm}
              leadingIcon={<CheckCircle className="w-4 h-4" />}
            >
              Confirm
            </Button>
            <Button variant="ghost" onClick={() => setConfirmId(null)}>
              Cancel
            </Button>
          </div>
          <p className="text-xs text-on-surface-variant mt-2">
            Phase 1 preview — no data is saved to any database.
          </p>
        </DialogContent>
      </Dialog>

      <nav
        aria-label="Nurse portal navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-outline-variant flex"
      >
        {[
          { icon: Home, label: 'Home', active: false },
          { icon: FileText, label: 'MAR', active: true },
          { icon: Users, label: 'Residents', active: false },
          { icon: Bell, label: 'Alerts', active: false },
        ].map(({ icon: Icon, label, active }) => (
          <button
            key={label}
            type="button"
            className={`flex-1 flex flex-col items-center justify-center min-h-[56px] gap-0.5 text-xs font-medium transition-colors ${
              active ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className="w-5 h-5" aria-hidden />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
