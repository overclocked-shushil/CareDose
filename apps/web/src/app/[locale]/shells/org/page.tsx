'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  StatusBadge,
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
  Users,
  Pill,
  AlertTriangle,
  CheckCircle,
  Settings,
  Bell,
  BarChart3,
  Home,
  ChevronDown,
  Package,
  TrendingUp,
} from 'lucide-react';

const NAV_ITEMS = [
  { icon: Home, label: 'Dashboard', active: true },
  { icon: Users, label: 'Residents', active: false },
  { icon: Pill, label: 'Medications', active: false },
  { icon: Package, label: 'Inventory', active: false },
  { icon: BarChart3, label: 'Reports', active: false },
  { icon: Settings, label: 'Settings', active: false },
];

const KPI_CARDS = [
  {
    label: 'Total Residents',
    value: '24',
    change: '+2 this month',
    icon: Users,
    color: 'text-primary',
  },
  {
    label: 'Active Medications',
    value: '87',
    change: '12 schedules updated',
    icon: Pill,
    color: 'text-secondary',
  },
  {
    label: 'Overdue Doses Today',
    value: '3',
    change: 'Requires attention',
    icon: AlertTriangle,
    color: 'text-error',
  },
  {
    label: 'Administered Today',
    value: '62',
    change: '94% compliance',
    icon: CheckCircle,
    color: 'text-success',
  },
  {
    label: 'Low Stock Alerts',
    value: '2',
    change: 'Reorder needed',
    icon: Package,
    color: 'text-warning',
  },
  {
    label: 'Avg Compliance',
    value: '94%',
    change: 'Last 30 days',
    icon: TrendingUp,
    color: 'text-primary',
  },
];

const MOCK_RESIDENTS = [
  {
    name: 'Kavitha Deshmukh',
    room: '204',
    age: 78,
    activeMeds: 4,
    lastCheck: '10:30 IST',
    status: 'due' as const,
  },
  {
    name: 'Ramaiah Hegde',
    room: '107',
    age: 82,
    activeMeds: 3,
    lastCheck: '11:00 IST',
    status: 'administered' as const,
  },
  {
    name: 'Sumathi Krishnan',
    room: '312',
    age: 74,
    activeMeds: 5,
    lastCheck: '09:45 IST',
    status: 'overdue' as const,
  },
  {
    name: 'Gopal Mukherjee',
    room: '215',
    age: 79,
    activeMeds: 2,
    lastCheck: '12:00 IST',
    status: 'administered' as const,
  },
  {
    name: 'Leela Nair',
    room: '108',
    age: 85,
    activeMeds: 6,
    lastCheck: '08:30 IST',
    status: 'upcoming' as const,
  },
];

export default function OrgShellPage() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-dvh bg-background flex">
      <aside className="hidden md:flex flex-col w-64 bg-surface border-r border-outline-variant fixed inset-y-0 left-0 z-30">
        <div className="p-4 border-b border-outline-variant">
          <p className="font-bold font-heading text-primary">CareDose</p>
          <p className="text-xs text-on-surface-variant mt-0.5">Shanti Nilaya Old Age Home</p>
          <Badge variant="primary" className="mt-2">
            Org Admin
          </Badge>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Organization navigation">
          {NAV_ITEMS.map(({ icon: Icon, label, active }) => (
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
          <p className="text-xs text-on-surface-variant">Admin Deepa Sharma</p>
          <p className="text-xs text-on-surface-variant opacity-70">Phase 1 — preview only</p>
        </div>
      </aside>

      <div className="flex-1 md:ml-64 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-6 h-14 flex items-center justify-between">
          <div>
            <h1 className="font-semibold font-heading text-on-surface">Dashboard</h1>
            <p className="text-xs text-on-surface-variant">
              Shanti Nilaya Old Age Home, Bengaluru —{' '}
              {new Date().toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            <LargePrintToggle />
            <Button variant="ghost" size="compact" aria-label="Notifications">
              <Bell className="w-4 h-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="max-w-[1360px] mx-auto space-y-6">
            <InformationalNotice />

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {KPI_CARDS.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <Card key={kpi.label} variant="elevated">
                    <CardContent className="pt-4 pb-3">
                      <Icon className={`w-5 h-5 ${kpi.color} mb-2`} aria-hidden />
                      <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.value}</p>
                      <p className="text-xs text-on-surface font-medium mt-0.5">{kpi.label}</p>
                      <p className="text-xs text-on-surface-variant mt-0.5">{kpi.change}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="overview">Resident Overview</TabsTrigger>
                <TabsTrigger value="compliance">Compliance</TabsTrigger>
                <TabsTrigger value="inventory">Inventory</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-4">
                <Card variant="elevated">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="text-base">Residents — Today&apos;s Status</CardTitle>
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
                        <DropdownMenuItem>All residents</DropdownMenuItem>
                        <DropdownMenuItem>Overdue only</DropdownMenuItem>
                        <DropdownMenuItem>Due now</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-outline-variant">
                            {['Resident', 'Room', 'Age', 'Active Meds', 'Last Check', 'Status'].map(
                              (h) => (
                                <th
                                  key={h}
                                  className="text-left text-xs font-medium text-on-surface-variant pb-2 pr-4"
                                >
                                  {h}
                                </th>
                              ),
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant/50">
                          {MOCK_RESIDENTS.map((r) => (
                            <tr key={r.name}>
                              <td className="py-2.5 pr-4 font-medium text-on-surface">{r.name}</td>
                              <td className="py-2.5 pr-4 text-on-surface-variant">{r.room}</td>
                              <td className="py-2.5 pr-4 text-on-surface-variant">{r.age}</td>
                              <td className="py-2.5 pr-4 font-mono text-on-surface-variant">
                                {r.activeMeds}
                              </td>
                              <td className="py-2.5 pr-4 font-mono text-xs text-on-surface-variant">
                                {r.lastCheck}
                              </td>
                              <td className="py-2.5">
                                <StatusBadge status={r.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="compliance" className="mt-4">
                <Card variant="tonal">
                  <CardContent className="py-8 text-center">
                    <BarChart3
                      className="w-8 h-8 text-on-surface-variant mx-auto mb-2"
                      aria-hidden
                    />
                    <p className="text-sm text-on-surface-variant">
                      Compliance charts available after Phase 2 database integration.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="inventory" className="mt-4">
                <Card variant="tonal">
                  <CardContent className="py-8 text-center">
                    <Package className="w-8 h-8 text-on-surface-variant mx-auto mb-2" aria-hidden />
                    <p className="text-sm text-on-surface-variant">
                      Inventory management available after Phase 2 database integration.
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
