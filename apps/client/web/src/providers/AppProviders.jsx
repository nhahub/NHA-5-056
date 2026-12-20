'use client';

import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { makeQueryClient } from '@/lib/query/client';
import { ThemeProvider } from '@/providers/theme/ThemeProvider';
import { Direction } from 'radix-ui';
import { Toaster } from 'sonner';
import { tokens } from '@/components/ui/tokens';
import { SessionLifecycle } from '@/lib/auth/SessionLifecycle';

export default function AppProviders({ children, dir }) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <Direction.Provider dir={dir}>
          <SessionLifecycle>{children}</SessionLifecycle>
          <Toaster
            position="top-center"
            dir={dir}
            toastOptions={{
              classNames: {
                toast: `${tokens.toast} rounded-lg font-[inherit] shadow-lg`,
              },
            }}
          />
        </Direction.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
