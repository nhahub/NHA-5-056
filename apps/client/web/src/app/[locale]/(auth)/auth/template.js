'use client';

import { useAuthFlow } from '@/features/auth/hooks/useAuthFlow';

// Re-mounts on every step: fade + 12px slide from the inline-end, reversed when going back.
export default function AuthTemplate({ children }) {
  const { direction } = useAuthFlow();
  return <div className={direction === 'back' ? 'auth-step-back' : 'auth-step'}>{children}</div>;
}
