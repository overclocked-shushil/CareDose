'use client';

import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@caredose/ui';

type ThemeMode = 'light' | 'dark';

interface AppearanceContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  largePrint: boolean;
  toggleLargePrint: () => void;
}

const AppearanceContext = React.createContext<AppearanceContextValue | null>(null);

export function useCareDoseAppearance(): AppearanceContextValue {
  const ctx = React.useContext(AppearanceContext);
  if (!ctx) {
    throw new Error('useCareDoseAppearance must be used inside Providers');
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }): React.ReactElement {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [theme, setTheme] = React.useState<ThemeMode>('light');
  const [largePrint, setLargePrint] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  React.useEffect(() => {
    const root = document.documentElement;
    if (largePrint) {
      root.classList.add('large-print-active');
    } else {
      root.classList.remove('large-print-active');
    }
  }, [largePrint]);

  const value = React.useMemo<AppearanceContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')),
      largePrint,
      toggleLargePrint: () => setLargePrint((prev) => !prev),
    }),
    [theme, largePrint],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceContext.Provider value={value}>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </AppearanceContext.Provider>
    </QueryClientProvider>
  );
}
