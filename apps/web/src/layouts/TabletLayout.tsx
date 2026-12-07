'use client';

import { useState, type ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { Badge } from '@caredose/ui';
import { ChevronLeft, Menu, X } from 'lucide-react';
import type { NavItem } from './MobileLayout';

export interface TabletLayoutProps {
  brandName: string;
  workspaceName: string;
  roleLabel: string;
  roleBadgeVariant?: 'primary' | 'neutral' | 'success' | 'warning' | 'error' | 'tertiary';
  title: string;
  subtitle?: string;
  footerPrimary?: string;
  footerSecondary?: string;
  backHref?: string;
  navItems: readonly NavItem[];
  activeNavId: string;
  onNavChange?: (id: string) => void;
  navAriaLabel?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

/**
 * Tablet-optimized intermediate layout (`768px–1023px`) featuring a collapsible
 * slide-over sidebar, touch-friendly 44px+ controls, and two-column-ready canvas.
 */
export function TabletLayout({
  brandName,
  workspaceName,
  roleLabel,
  roleBadgeVariant = 'primary',
  title,
  subtitle,
  footerPrimary,
  footerSecondary,
  backHref = '/',
  navItems,
  activeNavId,
  onNavChange,
  navAriaLabel = 'Tablet workspace navigation',
  headerActions,
  children,
}: TabletLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectNav = (id: string) => {
    onNavChange?.(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col" data-device-layout="tablet">
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant px-4 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="p-2 rounded-md border border-outline-variant bg-surface-container-low hover:bg-surface-container min-h-[44px] min-w-[44px] flex items-center justify-center text-on-surface"
            aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-semibold font-heading text-on-surface truncate">{title}</h1>
              <Badge variant={roleBadgeVariant} className="shrink-0">
                {roleLabel}
              </Badge>
            </div>
            {subtitle && <p className="text-xs text-on-surface-variant truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerActions}
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-scrim/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-surface border-r border-outline-variant flex flex-col h-full shadow-lg">
            <div className="p-4 border-b border-outline-variant flex items-center justify-between">
              <div>
                <p className="font-bold font-heading text-primary">{brandName}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{workspaceName}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-md hover:bg-surface-container min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label={navAriaLabel}>
              {navItems.map(({ id, label, icon: Icon, badgeCount, href }) => {
                const active = id === activeNavId;
                const itemClassName = `w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium min-h-[44px] transition-colors ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`;
                const content = (
                  <>
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden />
                      {label}
                    </span>
                    {typeof badgeCount === 'number' && badgeCount > 0 && (
                      <Badge variant="error">{badgeCount}</Badge>
                    )}
                  </>
                );

                if (href) {
                  return (
                    <Link
                      key={id}
                      href={href}
                      onClick={() => handleSelectNav(id)}
                      className={itemClassName}
                      aria-current={active ? 'page' : undefined}
                    >
                      {content}
                    </Link>
                  );
                }

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectNav(id)}
                    className={itemClassName}
                    aria-current={active ? 'page' : undefined}
                  >
                    {content}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-outline-variant space-y-2">
              {footerPrimary && <p className="text-xs text-on-surface-variant">{footerPrimary}</p>}
              {footerSecondary && (
                <p className="text-xs text-on-surface-variant opacity-75">{footerSecondary}</p>
              )}
              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href={backHref}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline min-h-[36px]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
                  CareDose Home
                </Link>
                <SignOutButton />
              </div>
            </div>
          </aside>
        </div>
      )}

      <main className="flex-1 p-5">
        <div className="max-w-4xl mx-auto space-y-5">{children}</div>
      </main>
    </div>
  );
}
