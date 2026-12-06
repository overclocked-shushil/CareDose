'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@caredose/ui';
import { useCareDoseAppearance } from './providers';

export function ThemeToggle(): React.ReactElement {
  const { theme, toggleTheme } = useCareDoseAppearance();
  const t = useTranslations('common');
  const isDark = theme === 'dark';

  return (
    <Button
      variant="outline"
      size="default"
      data-testid="theme-toggle"
      aria-pressed={isDark}
      onClick={toggleTheme}
      leadingIcon={isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      className="rounded-full"
    >
      {isDark ? t('themeLight') : t('themeDark')}
    </Button>
  );
}
