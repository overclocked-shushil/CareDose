'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useAuth } from './AuthProvider';

export interface SignOutButtonProps {
  compact?: boolean;
  className?: string;
}

export function SignOutButton({ compact = false, className = '' }: SignOutButtonProps) {
  const { auth, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  if (!auth) {
    return null;
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => void handleSignOut()}
        disabled={signingOut}
        className={`p-2 rounded-md hover:bg-on-primary/10 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-on-primary disabled:opacity-60 ${className}`}
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut className="w-4 h-4" aria-hidden />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={signingOut}
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-error hover:underline min-h-[36px] disabled:opacity-60 ${className}`}
    >
      <LogOut className="w-3.5 h-3.5" aria-hidden />
      <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
    </button>
  );
}
