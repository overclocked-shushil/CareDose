'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from '@/i18n/routing';
import {
  Button,
  Input,
  FormField,
  Card,
  CardContent,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  InformationalNotice,
} from '@caredose/ui';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';

const authSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type AuthFormValues = z.infer<typeof authSchema>;

function AuthForm({ role }: { role: string }) {
  const [showPw, setShowPw] = useState(false);
  const [previewNote, setPreviewNote] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({ resolver: zodResolver(authSchema) });

  const onSubmit = (data: AuthFormValues) => {
    setPreviewNote(
      `Preview validation passed for ${role} (${data.email}). No authentication occurs in Phase 1.`,
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label="Email address" id={`email-${role}`} error={errors.email?.message}>
        <div className="relative">
          <Mail
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
            aria-hidden
          />
          <Input
            id={`email-${role}`}
            type="email"
            placeholder="nurse@shantinilaya.org"
            className="pl-10"
            invalid={Boolean(errors.email)}
            {...register('email')}
          />
        </div>
      </FormField>
      <FormField label="Password" id={`password-${role}`} error={errors.password?.message}>
        <div className="relative">
          <Lock
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
            aria-hidden
          />
          <Input
            id={`password-${role}`}
            type={showPw ? 'text' : 'password'}
            placeholder="••••••••"
            className="pl-10 pr-10"
            invalid={Boolean(errors.password)}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPw((p) => !p)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label={showPw ? 'Hide password' : 'Show password'}
          >
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </FormField>
      <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
        Sign in
      </Button>
      {previewNote ? (
        <p className="text-center text-xs text-primary font-medium" role="status">
          {previewNote}
        </p>
      ) : (
        <p className="text-center text-xs text-on-surface-variant">
          Phase 1 preview — no real authentication.
        </p>
      )}
    </form>
  );
}

export default function AuthShellPage() {
  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header className="px-4 h-14 flex items-center justify-between border-b border-outline-variant bg-surface">
        <Link href="/" className="text-primary font-semibold font-heading">
          CareDose
        </Link>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary/10 rounded-xl flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl" aria-hidden>
                🌿
              </span>
            </div>
            <h1 className="text-2xl font-bold font-heading text-on-surface">Sign in to CareDose</h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Shanti Nilaya Old Age Home — Bengaluru
            </p>
          </div>

          <Card variant="elevated">
            <CardContent className="pt-6">
              <Tabs defaultValue="staff">
                <TabsList className="w-full mb-6">
                  <TabsTrigger value="staff" className="flex-1">
                    Staff / Nurse
                  </TabsTrigger>
                  <TabsTrigger value="family" className="flex-1">
                    Family Portal
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="staff">
                  <AuthForm role="staff" />
                </TabsContent>
                <TabsContent value="family">
                  <AuthForm role="family" />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          <div className="mt-6">
            <InformationalNotice compact />
          </div>

          <div className="mt-4 flex flex-wrap gap-3 justify-center">
            {[
              { label: 'Patient Portal', href: '/shells/family' },
              { label: 'Nurse Portal', href: '/shells/nurse' },
              { label: 'Org Admin', href: '/shells/org' },
              { label: 'Platform Admin', href: '/shells/platform' },
            ].map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className="text-xs text-primary underline underline-offset-2 hover:no-underline"
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
