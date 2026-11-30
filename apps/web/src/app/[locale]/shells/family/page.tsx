'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import {
  Card,
  CardContent,
  StatusBadge,
  InformationalNotice,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@caredose/ui';
import { ThemeToggle } from '@/components/appearance-controls';
import { Home, Pill, FileText, Bell, ChevronLeft } from 'lucide-react';

const MOCK_MEDICATIONS = [
  {
    name: 'Paracetamol',
    dose: '500mg',
    time: '08:00 IST',
    status: 'administered' as const,
    prescriber: 'Dr. Ramesh Kumar',
  },
  {
    name: 'Metformin',
    dose: '500mg',
    time: '13:00 IST',
    status: 'due' as const,
    prescriber: 'Dr. Ramesh Kumar',
  },
  {
    name: 'Atorvastatin',
    dose: '10mg',
    time: '21:00 IST',
    status: 'upcoming' as const,
    prescriber: 'Dr. Ramesh Kumar',
  },
  {
    name: 'Amlodipine',
    dose: '5mg',
    time: '08:00 IST',
    status: 'administered' as const,
    prescriber: 'Dr. Ramesh Kumar',
  },
];

const MOCK_VITALS = [
  {
    label: 'Blood Pressure',
    value: '128/82 mmHg',
    time: '08:30 IST',
    note: 'Recorded by Nurse Priya',
  },
  { label: 'Blood Glucose', value: '110 mg/dL', time: '07:45 IST', note: 'Fasting' },
  { label: 'Temperature', value: '36.6°C', time: '08:00 IST', note: 'Recorded in morning round' },
];

export default function FamilyShellPage() {
  const [activeTab, setActiveTab] = useState('today');

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="sticky top-0 z-40 bg-primary text-on-primary px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/shells/auth"
            className="p-2 rounded-sm hover:bg-on-primary/10 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div>
            <p className="font-semibold text-sm">Kavitha Deshmukh</p>
            <p className="text-xs opacity-75">Room 204 · Shanti Nilaya, Bengaluru</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 max-w-md mx-auto w-full px-4 py-4 pb-24 space-y-4">
        <InformationalNotice compact />

        <Card variant="featured">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full bg-on-primary-container/20 flex items-center justify-center text-xl"
                aria-hidden
              >
                👵
              </div>
              <div>
                <p className="font-semibold font-heading text-on-primary-container">
                  Kavitha Deshmukh
                </p>
                <p className="text-xs text-on-primary-container/70">78 yrs · Female · Room 204</p>
                <p className="text-xs text-on-primary-container/70">
                  Dr. Ramesh Kumar · Shanti Nilaya Old Age Home
                </p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-on-primary-container/20 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">4</p>
                <p className="text-xs text-on-primary-container/70">Medications</p>
              </div>
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">2</p>
                <p className="text-xs text-on-primary-container/70">Done today</p>
              </div>
              <div>
                <p className="text-lg font-bold font-heading text-on-primary-container">1</p>
                <p className="text-xs text-on-primary-container/70">Upcoming</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full">
            <TabsTrigger value="today" className="flex-1">
              Today
            </TabsTrigger>
            <TabsTrigger value="vitals" className="flex-1">
              Vitals
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-1">
              History
            </TabsTrigger>
          </TabsList>

          <TabsContent value="today" className="space-y-3 mt-3">
            {MOCK_MEDICATIONS.map((med) => (
              <Card key={`${med.name}-${med.time}`} variant="elevated">
                <CardContent className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Pill className="w-4 h-4 text-primary" aria-hidden />
                        <p className="font-medium text-sm text-on-surface">{med.name}</p>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5 font-mono">
                        {med.dose} · {med.time}
                      </p>
                      <p className="text-xs text-on-surface-variant">{med.prescriber}</p>
                    </div>
                    <StatusBadge status={med.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
            <p className="text-xs text-center text-on-surface-variant px-4">
              Read-only view. Clinical instructions are sourced from authorized care records only.
            </p>
          </TabsContent>

          <TabsContent value="vitals" className="space-y-3 mt-3">
            {MOCK_VITALS.map((vital) => (
              <Card key={vital.label} variant="tonal">
                <CardContent className="py-3">
                  <p className="text-xs text-on-surface-variant font-medium uppercase tracking-wide">
                    {vital.label}
                  </p>
                  <p className="text-xl font-bold font-mono text-on-surface mt-0.5">
                    {vital.value}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {vital.time} · {vital.note}
                  </p>
                </CardContent>
              </Card>
            ))}
            <p className="text-xs text-center text-on-surface-variant px-4">
              Vitals are recorded by care staff. CareDose does not interpret these values
              clinically.
            </p>
          </TabsContent>

          <TabsContent value="history" className="mt-3">
            <Card variant="tonal">
              <CardContent className="py-6 text-center">
                <FileText className="w-8 h-8 text-on-surface-variant mx-auto mb-2" aria-hidden />
                <p className="text-sm text-on-surface-variant">
                  30-day history will be available after database integration (Phase 2).
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <nav
        aria-label="Patient portal navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-outline-variant flex"
      >
        {[
          { icon: Home, label: 'Home', active: true },
          { icon: Pill, label: 'Medicines', active: false },
          { icon: Bell, label: 'Alerts', active: false },
          { icon: FileText, label: 'Reports', active: false },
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
