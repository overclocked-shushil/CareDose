'use client';

import type { ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/appearance-controls';
import { Badge } from '@caredose/ui';
import { ChevronLeft } from 'lucide-react';
import type { NavItem } from './MobileLayout';

export interface DesktopLayoutProps {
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
 * Dedicated desktop application shell (`>= 1024px`) with a persistent left sidebar,
 * sticky top header, and wide multi-column dashboard canvas.
 */
export function DesktopLayout({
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
  navAriaLabel = 'Desktop workspace navigation',
  headerActions,
  children,
}: DesktopLayoutProps) {
  return (
    <div className="min-h-dvh bg-background flex" data-device-layout="desktop">
      <aside className="flex flex-col w-64 bg-surface border-r border-outline-variant fixed inset-y-0 left-0 z-30">
        <div className="p-4 border-b border-outline-variant space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Link href={backHref} className="font-bold font-heading text-primary hover:underline">
              {brandName}
            </Link>
            <Badge variant={roleBadgeVariant}>{roleLabel}</Badge>
          </div>
          <p className="text-xs text-on-surface-variant">{workspaceName}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label={navAriaLabel}>
          {navItems.map(({ id, label, icon: Icon, badgeCount, href, section }, idx) => {
            const prevSection = idx > 0 ? navItems[idx - 1]?.section : undefined;
            const showSectionHeader = Boolean(section && section !== prevSection);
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

            const navElement = href ? (
              <Link
                href={href}
                onClick={() => onNavChange?.(id)}
                className={itemClassName}
                aria-current={active ? 'page' : undefined}
              >
                {content}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => onNavChange?.(id)}
                className={itemClassName}
                aria-current={active ? 'page' : undefined}
              >
                {content}
              </button>
            );

            return (
              <div key={id}>
                {showSectionHeader && (
                  <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    {section}
                  </p>
                )}
                {navElement}
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-outline-variant space-y-1.5">
          {footerPrimary && <p className="text-xs text-on-surface-variant">{footerPrimary}</p>}
          {footerSecondary && (
            <p className="text-xs text-on-surface-variant">{footerSecondary}</p>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
              CareDose Home
            </Link>
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="flex-1 ml-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-semibold font-heading text-on-surface truncate">{title}</h1>
            {subtitle && <p className="text-xs text-on-surface-variant truncate">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-6">
          <div className="max-w-[1440px] mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
