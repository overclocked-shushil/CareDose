'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  InformationalNotice,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@caredose/ui';
import { ThemeToggle, LargePrintToggle } from '@/components/appearance-controls';
import { LocaleSwitcher } from '@/components/locale-switcher';
import {
  Building2,
  Users,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Settings,
  ChevronDown,
  CheckCircle,
  Clock,
  Globe,
} from 'lucide-react';

const PLATFORM_NAV = [
  { icon: Globe, label: 'Overview', active: true },
  { icon: Building2, label: 'Tenants', active: false },
  { icon: Users, label: 'Admins', active: false },
  { icon: ShieldCheck, label: 'Audit Log', active: false },
  { icon: Settings, label: 'Platform Config', active: false },
];

const PLATFORM_KPI = [
  { label: 'Total Tenants', value: '8', icon: Building2, color: 'text-primary' },
  { label: 'Total Residents', value: '187', icon: Users, color: 'text-secondary' },
  { label: 'Active Orgs', value: '7', icon: CheckCircle, color: 'text-success' },
  { label: 'Incidents (30d)', value: '2', icon: AlertTriangle, color: 'text-error' },
  { label: 'Avg Compliance', value: '91%', icon: TrendingUp, color: 'text-primary' },
  { label: 'Pending Setup', value: '1', icon: Clock, color: 'text-warning' },
];

const MOCK_TENANTS = [
  {
    id: 'T001',
    name: 'Shanti Nilaya Old Age Home',
    city: 'Bengaluru',
    plan: 'Standard',
    residents: 24,
    compliance: '94%',
    status: 'active',
  },
  {
    id: 'T002',
    name: 'Asha Griha Care Centre',
    city: 'Mysuru',
    plan: 'Standard',
    residents: 32,
    compliance: '89%',
    status: 'active',
  },
  {
    id: 'T003',
    name: 'Prabhat Senior Living',
    city: 'Pune',
    plan: 'Basic',
    residents: 18,
    compliance: '96%',
    status: 'active',
  },
  {
    id: 'T004',
    name: 'Vatsalya Old Age Home',
    city: 'Hyderabad',
    plan: 'Standard',
    residents: 41,
    compliance: '88%',
    status: 'active',
  },
  {
    id: 'T005',
    name: 'Sukh Sadan NGO',
    city: 'Mumbai',
    plan: 'NGO-Free',
    residents: 15,
    compliance: '92%',
    status: 'active',
  },
  {
    id: 'T006',
    name: 'Ananya Care Foundation',
    city: 'Chennai',
    plan: 'NGO-Free',
    residents: 28,
    compliance: '90%',
    status: 'active',
  },
  {
    id: 'T007',
    name: 'Sahara Senior Home',
    city: 'Ahmedabad',
    plan: 'Basic',
    residents: 22,
    compliance: '87%',
    status: 'active',
  },
  {
    id: 'T008',
    name: 'New Hope Elder Care',
    city: 'Jaipur',
    plan: 'Standard',
    residents: 0,
    compliance: '—',
    status: 'pending',
  },
];

const PLAN_VARIANT: Record<string, 'primary' | 'neutral' | 'success' | 'tertiary'> = {
  Standard: 'primary',
  Basic: 'neutral',
  'NGO-Free': 'success',
};

export default function PlatformShellPage() {
  const [activeTab, setActiveTab] = useState('tenants');

  return (
    <div className="min-h-dvh bg-background flex">
      <aside className="hidden md:flex flex-col w-64 bg-surface border-r border-outline-variant fixed inset-y-0 left-0 z-30">
        <div className="p-4 border-b border-outline-variant">
          <p className="font-bold font-heading text-primary">CareDose</p>
          <p className="text-xs text-on-surface-variant mt-0.5">Platform Console</p>
          <Badge variant="error" className="mt-2">
            Super Admin
          </Badge>
        </div>
        <nav className="flex-1 p-3 space-y-1" aria-label="Platform navigation">
          {PLATFORM_NAV.map(({ icon: Icon, label, active }) => (
            <button
              key={label}
              type="button"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium min-h-[44px] transition-colors ${
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden />
              {label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-outline-variant">
          <p className="text-xs text-on-surface-variant">Platform Admin</p>
          <p className="text-xs text-on-surface-variant opacity-70">Phase 1 — preview only</p>
        </div>
      </aside>

      <div className="flex-1 md:ml-64 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-6 h-14 flex items-center justify-between">
          <div>
            <h1 className="font-semibold font-heading text-on-surface">Platform Overview</h1>
            <p className="text-xs text-on-surface-variant">
              All tenants ·{' '}
              {new Date().toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            <LargePrintToggle />
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="max-w-[1360px] mx-auto space-y-6">
            <InformationalNotice />

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {PLATFORM_KPI.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <Card key={kpi.label} variant="elevated">
                    <CardContent className="pt-4 pb-3">
                      <Icon className={`w-5 h-5 ${kpi.color} mb-2`} aria-hidden />
                      <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.value}</p>
                      <p className="text-xs text-on-surface font-medium mt-0.5">{kpi.label}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="tenants">Tenant Registry</TabsTrigger>
                <TabsTrigger value="audit">Audit Log</TabsTrigger>
                <TabsTrigger value="config">Platform Config</TabsTrigger>
              </TabsList>

              <TabsContent value="tenants" className="mt-4">
                <Card variant="elevated">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-base">
                      Registered Tenants ({MOCK_TENANTS.length})
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="compact"
                            trailingIcon={<ChevronDown className="w-4 h-4" />}
                          >
                            Filter
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem>All tenants</DropdownMenuItem>
                          <DropdownMenuItem>Active only</DropdownMenuItem>
                          <DropdownMenuItem>Pending setup</DropdownMenuItem>
                          <DropdownMenuItem>NGO plans</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Button variant="primary" size="compact">
                        + Add Tenant
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-outline-variant">
                            {[
                              'ID',
                              'Organization',
                              'City',
                              'Plan',
                              'Residents',
                              'Compliance',
                              'Status',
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
                          {MOCK_TENANTS.map((tenant) => (
                            <tr key={tenant.id}>
                              <td className="py-2.5 pr-4 font-mono text-xs text-on-surface-variant">
                                {tenant.id}
                              </td>
                              <td className="py-2.5 pr-4 font-medium text-on-surface">
                                {tenant.name}
                              </td>
                              <td className="py-2.5 pr-4 text-on-surface-variant">{tenant.city}</td>
                              <td className="py-2.5 pr-4">
                                <Badge variant={PLAN_VARIANT[tenant.plan] ?? 'neutral'}>
                                  {tenant.plan}
                                </Badge>
                              </td>
                              <td className="py-2.5 pr-4 font-mono text-on-surface-variant">
                                {tenant.residents}
                              </td>
                              <td className="py-2.5 pr-4 font-mono text-on-surface-variant">
                                {tenant.compliance}
                              </td>
                              <td className="py-2.5">
                                <Badge variant={tenant.status === 'active' ? 'success' : 'warning'}>
                                  {tenant.status === 'active' ? 'Active' : 'Pending'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="audit" className="mt-4">
                <Card variant="tonal">
                  <CardContent className="py-8 text-center">
                    <ShieldCheck
                      className="w-8 h-8 text-on-surface-variant mx-auto mb-2"
                      aria-hidden
                    />
                    <p className="text-sm text-on-surface-variant">
                      Audit log available after Phase 2 database integration.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="config" className="mt-4">
                <Card variant="tonal">
                  <CardContent className="py-8 text-center">
                    <Settings
                      className="w-8 h-8 text-on-surface-variant mx-auto mb-2"
                      aria-hidden
                    />
                    <p className="text-sm text-on-surface-variant">
                      Platform configuration available in a later phase.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </div>
  );
}
