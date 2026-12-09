'use client';

import type { ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { ThemeToggle } from '@/components/appearance-controls';
import { ChevronLeft, type LucideIcon } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
  href?: string;
  section?: string;
}

export interface MobileLayoutProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  headerBadge?: ReactNode;
  navItems: readonly NavItem[];
  activeNavId: string;
  onNavChange?: (id: string) => void;
  navAriaLabel?: string;
  children: ReactNode;
}

/**
 * Mobile-first application shell with a compact sticky header, safe-area support,
 * single-column scrollable content, and a 56px-target bottom navigation bar.
 */
export function MobileLayout({
  title,
  subtitle,
  backHref = '/',
  headerBadge,
  navItems,
  activeNavId,
  onNavChange,
  navAriaLabel = 'Primary mobile navigation',
  children,
}: MobileLayoutProps) {
  return (
    <div className="min-h-dvh bg-background flex flex-col" data-device-layout="mobile">
      <header className="sticky top-0 z-40 bg-primary text-on-primary pt-safe px-4 py-2.5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={backHref}
              className="p-2 -ml-2 rounded-md hover:bg-on-primary/10 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-on-primary"
              aria-label="Back to CareDose home"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden />
            </Link>
            <div className="min-w-0">
              <h1 className="font-semibold font-heading text-sm leading-tight truncate">{title}</h1>
              {subtitle && <p className="text-xs opacity-80 truncate">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {headerBadge}
            <ThemeToggle />
            <SignOutButton compact />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-4 pb-24 space-y-4">
        {children}
      </main>

      <nav
        aria-label={navAriaLabel}
        className="fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-outline-variant pb-safe flex"
      >
        {navItems.map(({ id, label, icon: Icon, badgeCount, href }) => {
          const active = id === activeNavId;
          const itemClassName = `relative flex-1 flex flex-col items-center justify-center min-h-[56px] px-1 gap-0.5 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
            active ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
          }`;
          const content = (
            <>
              <span className="relative">
                <Icon className="w-5 h-5" aria-hidden />
                {typeof badgeCount === 'number' && badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-error text-on-error text-[10px] font-bold flex items-center justify-center">
                    {badgeCount}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full">{label}</span>
            </>
          );

          if (href) {
            return (
              <Link
                key={id}
                href={href}
                onClick={() => onNavChange?.(id)}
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
              onClick={() => onNavChange?.(id)}
              className={itemClassName}
              aria-current={active ? 'page' : undefined}
            >
              {content}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
