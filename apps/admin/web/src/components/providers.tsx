/**
 * src/components/providers.tsx
 * ------------------------------------------------------------------
 * Application providers wrapper.
 * Includes: AuthProvider, ThemeProvider, LocationProvider, etc.
 */

import type { ReactNode } from 'react'
import { BrowserRouter } from 'react-router'
import { Provider } from 'react-redux'
import { Toaster } from 'sonner'
import { Direction } from 'radix-ui'
import { useAdminLocale } from '@/features/services/i18n'

import { AuthProvider } from '@/contexts/AuthContext'
import { store } from '@/store'

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  const { isRtl } = useAdminLocale()
  return (
    <Direction.Provider dir={isRtl ? 'rtl' : 'ltr'}>
    <Provider store={store}>
      <BrowserRouter>
        <AuthProvider>
          {children}
          <Toaster
            position={isRtl ? "top-left" : "top-right"}
            richColors
            closeButton
            toastOptions={{
              duration: 4000,
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </Provider>
    </Direction.Provider>
  )
}
