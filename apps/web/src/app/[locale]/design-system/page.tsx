'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from '@/i18n/routing';
import {
  Button,
  IconButton,
  Input,
  Textarea,
  FormField,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  StatusBadge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  EmptyState,
  LoadingState,
  ErrorState,
  InformationalNotice,
} from '@caredose/ui';
import {
  MEDICATION_STATUS_VALUES,
  formatOrganizationDateTime,
  type Locale,
} from '@caredose/shared';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle, LargePrintToggle } from '@/components/appearance-controls';
import { Bell, Settings, ChevronDown, Heart, Plus, Trash2, Edit, Search } from 'lucide-react';

const LIGHT_COLORS = [
  { name: 'Primary', var: '--cd-primary', hex: '#00433D' },
  { name: 'Primary Container', var: '--cd-primary-container', hex: '#0F5C54' },
  { name: 'On Primary', var: '--cd-on-primary', hex: '#FFFFFF' },
  { name: 'Secondary', var: '--cd-secondary', hex: '#48645E' },
  { name: 'Secondary Container', var: '--cd-secondary-container', hex: '#D1E8E2' },
  { name: 'Terracotta', var: '--cd-terracotta', hex: '#B85A32' },
  { name: 'Error', var: '--cd-error', hex: '#BA1A1A' },
  { name: 'Warning', var: '--cd-warning', hex: '#7C4F00' },
  { name: 'Success', var: '--cd-success', hex: '#1E6B44' },
  { name: 'Background', var: '--cd-background', hex: '#F9FAF6' },
  { name: 'Surface', var: '--cd-surface', hex: '#F9FAF6' },
  { name: 'Surface Container', var: '--cd-surface-container', hex: '#EFF1EC' },
  { name: 'On Surface', var: '--cd-on-surface', hex: '#191D1B' },
  { name: 'On Surface Variant', var: '--cd-on-surface-variant', hex: '#3F4945' },
  { name: 'Outline', var: '--cd-outline', hex: '#6F7C79' },
  { name: 'Outline Variant', var: '--cd-outline-variant', hex: '#BEC9C5' },
];

const SPACING_SCALE = [
  { name: 'spacing-1', value: '4px', className: 'w-1 h-4' },
  { name: 'spacing-2', value: '8px', className: 'w-2 h-4' },
  { name: 'spacing-3', value: '12px', className: 'w-3 h-4' },
  { name: 'spacing-4', value: '16px', className: 'w-4 h-4' },
  { name: 'spacing-6', value: '24px', className: 'w-6 h-4' },
  { name: 'spacing-8', value: '32px', className: 'w-8 h-4' },
];

const RADIUS_TOKENS = [
  { name: 'xs', value: '6px', className: 'rounded-xs' },
  { name: 'sm', value: '10px', className: 'rounded-sm' },
  { name: 'md', value: '12px', className: 'rounded-md' },
  { name: 'lg', value: '16px', className: 'rounded-lg' },
  { name: 'xl', value: '20px', className: 'rounded-xl' },
  { name: 'pill', value: '9999px', className: 'rounded-full' },
];

const TYPOGRAPHY_SCALE = [
  { name: 'Display Large', className: 'text-5xl font-bold font-heading', sample: 'Aa' },
  { name: 'Display Medium', className: 'text-4xl font-bold font-heading', sample: 'Aa' },
  { name: 'Heading Large', className: 'text-3xl font-semibold font-heading', sample: 'CareDose' },
  {
    name: 'Heading Medium',
    className: 'text-2xl font-semibold font-heading',
    sample: 'Patient Overview',
  },
  {
    name: 'Heading Small',
    className: 'text-xl font-semibold font-heading',
    sample: 'Medication Schedule',
  },
  { name: 'Title Medium', className: 'text-base font-medium font-heading', sample: 'Morning Dose' },
  {
    name: 'Body Large',
    className: 'text-base font-body',
    sample: 'Administer 500mg Paracetamol at 08:00 IST',
  },
  {
    name: 'Body Medium',
    className: 'text-sm font-body',
    sample: 'Resident: Kavitha Deshmukh · Room 204',
  },
  { name: 'Label Small', className: 'text-xs font-medium font-heading', sample: 'DUE IN 15 MIN' },
  { name: 'Code', className: 'text-sm font-mono', sample: '500mg · 08:00:00 IST' },
];

const demoSchema = z.object({
  residentCode: z.string().min(3, 'Enter a resident code (e.g. RES-204)'),
  careNote: z.string().max(200, 'Notes must be under 200 characters').optional(),
});

type DemoFormValues = z.infer<typeof demoSchema>;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="py-10 border-b border-outline-variant last:border-b-0">
      <div className="mb-6">
        <h2 className="text-2xl font-bold font-heading text-on-surface flex items-center gap-2">
          <span className="w-1 h-6 bg-primary rounded-full inline-block" aria-hidden />
          {title}
        </h2>
        {description ? <p className="text-sm text-on-surface-variant mt-1">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  const locale = useLocale() as Locale;
  const t = useTranslations('designSystem');
  const tCommon = useTranslations('common');
  const tStatuses = useTranslations('statuses');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [validatedMsg, setValidatedMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<DemoFormValues>({
    resolver: zodResolver(demoSchema),
  });

  const onSubmit = () => {
    setValidatedMsg(t('formDemo.validatedMsg'));
  };

  return (
    <div className="min-h-dvh bg-background">
      <div className="sticky top-0 z-50 bg-surface border-b border-outline-variant shadow-sm">
        <div className="max-w-[1360px] mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-primary font-semibold font-heading hover:underline">
              ← {tCommon('brandName')}
            </Link>
            <span className="text-on-surface-variant">/</span>
            <span className="text-on-surface font-medium">{t('title')}</span>
          </div>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
            <LargePrintToggle />
          </div>
        </div>
      </div>

      <div className="max-w-[1360px] mx-auto px-4 py-8">
        <div className="mb-8">
          <InformationalNotice title={tCommon('safetyTitle')} description={tCommon('safetyBody')} />
        </div>

        {/* 1. Palettes */}
        <Section
          id="palettes"
          title={t('sections.palettes.title')}
          description={t('sections.palettes.description')}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {LIGHT_COLORS.map((color) => (
              <div key={color.var} className="flex flex-col gap-1">
                <div
                  className="h-16 rounded-md border border-outline-variant"
                  style={{ backgroundColor: color.hex }}
                />
                <p className="text-xs font-medium text-on-surface">{color.name}</p>
                <p className="text-xs font-mono text-on-surface-variant">{color.hex}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* 2. Typography */}
        <Section
          id="typography"
          title={t('sections.typography.title')}
          description={t('sections.typography.description')}
        >
          <div className="space-y-4">
            {TYPOGRAPHY_SCALE.map((item) => (
              <div
                key={item.name}
                className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6"
              >
                <span className="text-xs text-on-surface-variant w-40 shrink-0 font-mono">
                  {item.name}
                </span>
                <span className={`text-on-surface ${item.className}`}>{item.sample}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* 3. Spacing */}
        <Section
          id="spacing"
          title={t('sections.spacing.title')}
          description={t('sections.spacing.description')}
        >
          <div className="space-y-3">
            {SPACING_SCALE.map((s) => (
              <div key={s.name} className="flex items-center gap-4">
                <span className="text-xs font-mono text-on-surface-variant w-24">{s.name}</span>
                <div className={`${s.className} bg-primary rounded-sm`} />
                <span className="text-xs text-on-surface-variant">{s.value}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* 4. Radii */}
        <Section
          id="radii"
          title={t('sections.radii.title')}
          description={t('sections.radii.description')}
        >
          <div className="flex flex-wrap gap-4">
            {RADIUS_TOKENS.map((r) => (
              <div key={r.name} className="flex flex-col items-center gap-2">
                <div
                  className={`w-16 h-16 bg-primary/15 border-2 border-primary/30 ${r.className}`}
                />
                <p className="text-xs font-mono text-on-surface-variant text-center">{r.name}</p>
                <p className="text-xs text-on-surface-variant">{r.value}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* 5. Buttons */}
        <Section
          id="buttons"
          title={t('sections.buttons.title')}
          description={t('sections.buttons.description')}
        >
          <div className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" size="compact">
                Compact Primary
              </Button>
              <Button variant="primary" size="default">
                Default Primary
              </Button>
              <Button variant="primary" size="lg">
                Large Primary
              </Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" leadingIcon={<Plus className="w-4 h-4" />}>
                Add Resident
              </Button>
              <Button variant="outline" trailingIcon={<ChevronDown className="w-4 h-4" />}>
                Filter
              </Button>
              <Button variant="primary" loading>
                Saving…
              </Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
            </div>
            <div className="flex flex-wrap gap-3">
              <IconButton aria-label="Notifications">
                <Bell className="w-5 h-5" />
              </IconButton>
              <IconButton aria-label="Settings" variant="outline">
                <Settings className="w-5 h-5" />
              </IconButton>
              <IconButton aria-label="Search" variant="ghost">
                <Search className="w-5 h-5" />
              </IconButton>
            </div>
          </div>
        </Section>

        {/* 6. Forms */}
        <Section
          id="forms"
          title={t('sections.forms.title')}
          description={t('sections.forms.description')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <FormField
                id="sample-name"
                label="Resident Name"
                hint="As listed in the resident register"
              >
                <Input id="sample-name" placeholder="e.g. Kavitha Deshmukh" />
              </FormField>
              <FormField id="sample-qty" label="Medication Quantity">
                <Input id="sample-qty" monospace placeholder="500mg" />
              </FormField>
              <FormField id="sample-notes" label="Notes" hint="Max 200 characters">
                <Textarea
                  id="sample-notes"
                  placeholder="Add any operational instructions…"
                  rows={3}
                />
              </FormField>
              <FormField id="sample-invalid" label="Invalid field" error="This field has an error">
                <Input id="sample-invalid" invalid value="bad input" readOnly />
              </FormField>
            </div>

            <div className="bg-surface-container p-5 rounded-lg border border-outline-variant">
              <h3 className="font-semibold font-heading text-on-surface mb-4">
                {t('sections.forms.title')}
              </h3>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <FormField
                  id="demo-resident-code"
                  label={t('formDemo.residentLabel')}
                  hint={t('formDemo.residentHint')}
                  error={errors.residentCode?.message}
                >
                  <Input
                    id="demo-resident-code"
                    placeholder="RES-204"
                    invalid={Boolean(errors.residentCode)}
                    {...register('residentCode')}
                  />
                </FormField>
                <FormField
                  id="demo-care-note"
                  label={t('formDemo.careNoteLabel')}
                  hint={t('formDemo.careNoteHint')}
                  error={errors.careNote?.message}
                >
                  <Textarea id="demo-care-note" rows={2} {...register('careNote')} />
                </FormField>
                <div className="flex gap-3">
                  <Button type="submit" variant="primary">
                    {t('formDemo.submitBtn')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      reset();
                      setValidatedMsg(null);
                    }}
                  >
                    Reset
                  </Button>
                </div>
                {validatedMsg ? (
                  <p className="text-xs text-primary font-medium" role="status">
                    {validatedMsg}
                  </p>
                ) : null}
              </form>
            </div>
          </div>
        </Section>

        {/* 7. Cards & Badges & States */}
        <Section
          id="cards"
          title={t('sections.cards.title')}
          description={t('sections.cards.description')}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card variant="elevated">
              <CardHeader>
                <CardTitle>Elevated Card</CardTitle>
                <CardDescription>Default card surface</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-on-surface-variant">Used for primary content areas.</p>
              </CardContent>
            </Card>
            <Card variant="tonal">
              <CardHeader>
                <CardTitle>Tonal Card</CardTitle>
                <CardDescription>Subtle container surface</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-on-surface-variant">Used for grouped sections.</p>
              </CardContent>
            </Card>
            <Card variant="featured">
              <CardHeader>
                <CardTitle>Featured Card</CardTitle>
                <CardDescription>Highlighted content</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-on-primary-container">
                  Used for important operational cards.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="primary">Primary</Badge>
            <Badge variant="success">Active</Badge>
            <Badge variant="warning">Pending</Badge>
            <Badge variant="error">Critical</Badge>
            <Badge variant="tertiary">Tertiary</Badge>
            <Badge variant="neutral" dot>
              With dot
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <EmptyState
              title="No residents yet"
              description="Add residents to start tracking medication schedules."
              action={
                <Button variant="primary" leadingIcon={<Plus className="w-4 h-4" />}>
                  Add Resident
                </Button>
              }
            />
            <LoadingState label="Loading medication schedule…" />
            <ErrorState
              title="Could not load data"
              description="Check your connection and try again."
              action={
                <Button variant="outline" size="compact">
                  Retry
                </Button>
              }
            />
          </div>
        </Section>

        {/* 8. Medication Status Badges */}
        <Section
          id="statuses"
          title={t('sections.statuses.title')}
          description={t('sections.statuses.description')}
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {MEDICATION_STATUS_VALUES.map((status) => (
              <div
                key={status}
                className="flex flex-col items-start gap-2 p-3 bg-surface-container rounded-md"
              >
                <StatusBadge status={status} label={tStatuses(`${status}.label`)} />
                <p className="text-xs text-on-surface-variant font-mono">{status}</p>
                <p className="text-xs text-on-surface-variant">
                  {tStatuses(`${status}.description`)}
                </p>
              </div>
            ))}
          </div>
        </Section>

        {/* 9. Overlays */}
        <Section
          id="overlays"
          title={t('sections.overlays.title')}
          description={t('sections.overlays.description')}
        >
          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-medium text-on-surface-variant mb-3">Tabs</h3>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="medications">Medications</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                </TabsList>
                <TabsContent value="overview">
                  <Card className="mt-3">
                    <CardContent>
                      <p className="text-sm text-on-surface-variant py-2">
                        Overview content — resident summary, upcoming doses.
                      </p>
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="medications">
                  <Card className="mt-3">
                    <CardContent>
                      <p className="text-sm text-on-surface-variant py-2">
                        Medication list — all active schedules.
                      </p>
                    </CardContent>
                  </Card>
                </TabsContent>
                <TabsContent value="history">
                  <Card className="mt-3">
                    <CardContent>
                      <p className="text-sm text-on-surface-variant py-2">
                        Administration history — past 30 days.
                      </p>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">Open Confirm Dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Confirm Administration</DialogTitle>
                    <DialogDescription>
                      Record administration of <strong>Paracetamol 500mg</strong> for{' '}
                      <strong>Kavitha Deshmukh (Room 204)</strong>.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex gap-3 mt-4">
                    <Button variant="primary" onClick={() => setDialogOpen(false)}>
                      Confirm
                    </Button>
                    <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" trailingIcon={<ChevronDown className="w-4 h-4" />}>
                    Actions
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>
                    <Edit className="w-4 h-4 mr-2" />
                    Edit Resident
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Bell className="w-4 h-4 mr-2" />
                    Set Reminder
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-error">
                    <Trash2 className="w-4 h-4 mr-2" />
                    Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" leadingIcon={<Heart className="w-4 h-4" />}>
                    Hover me
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Resident care indicator</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </Section>

        {/* 10. Responsive */}
        <Section
          id="responsive"
          title={t('sections.responsive.title')}
          description={t('sections.responsive.description')}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card variant="tonal">
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Mobile layout preview (max-w-sm)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-w-sm mx-auto border border-outline-variant rounded-lg overflow-hidden">
                  <div className="bg-primary text-on-primary px-4 py-3 flex items-center justify-between">
                    <span className="font-semibold text-sm">CareDose</span>
                    <span className="text-xs opacity-80">Nurse Portal</span>
                  </div>
                  <div className="p-3 space-y-2">
                    {['Paracetamol 500mg', 'Metformin 500mg', 'Atorvastatin 10mg'].map((med) => (
                      <div
                        key={med}
                        className="bg-surface border border-outline-variant rounded-md p-3 flex items-center justify-between"
                      >
                        <span className="text-xs font-medium text-on-surface">{med}</span>
                        <StatusBadge status="due" label={tStatuses('due.label')} />
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card variant="tonal">
              <CardHeader>
                <CardTitle className="text-sm font-medium">Desktop KPI strip</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Total Residents', value: '24', color: 'text-primary' },
                    { label: 'Due Doses', value: '7', color: 'text-warning' },
                    { label: 'Administered', value: '62', color: 'text-success' },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-surface border border-outline-variant rounded-md p-3 text-center"
                    >
                      <p className={`text-2xl font-bold font-heading ${kpi.color}`}>{kpi.value}</p>
                      <p className="text-xs text-on-surface-variant mt-1">{kpi.label}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </Section>

        {/* 11. Accessibility */}
        <Section
          id="accessibility"
          title={t('sections.accessibility.title')}
          description={t('sections.accessibility.description')}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary">Focus me</Button>
              <Button variant="outline">Or me</Button>
              <Input className="w-48" placeholder="Or type here" aria-label="Sample focus input" />
            </div>
            <div className="flex flex-wrap gap-2">
              {MEDICATION_STATUS_VALUES.map((s) => (
                <StatusBadge key={s} status={s} label={tStatuses(`${s}.label`)} />
              ))}
            </div>
          </div>
        </Section>

        {/* 12. Localization */}
        <Section
          id="localization"
          title={t('sections.localization.title')}
          description={t('sections.localization.description')}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { lang: 'English', greeting: 'Hello', due: 'Due', note: 'Default locale' },
                { lang: 'हिन्दी', greeting: 'नमस्ते', due: 'देय', note: 'Hindi locale' },
                { lang: 'ಕನ್ನಡ', greeting: 'ನಮಸ್ಕಾರ', due: 'ಬಾಕಿ', note: 'Kannada locale' },
              ].map((item) => (
                <div
                  key={item.lang}
                  className="p-4 bg-surface-container border border-outline-variant rounded-md"
                >
                  <p className="font-semibold font-heading text-on-surface">{item.lang}</p>
                  <p className="text-2xl text-primary my-1">{item.greeting}</p>
                  <Badge variant="warning">{item.due}</Badge>
                  <p className="text-xs text-on-surface-variant mt-2">{item.note}</p>
                </div>
              ))}
            </div>
            <div className="p-4 bg-surface-container border border-outline-variant rounded-md">
              <p className="text-sm font-medium text-on-surface mb-1">
                {tCommon('organizationTimezoneLabel')}
              </p>
              <p className="text-sm font-mono text-on-surface-variant">
                {formatOrganizationDateTime(new Date(), locale)}
              </p>
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
