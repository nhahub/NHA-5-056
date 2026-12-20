import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Providers } from '@/components/providers'
import { initializeAdminLocale } from '@/features/services/i18n'
import { applyTheme, resolveInitialTheme } from '@/lib/theme'

// Apply the persisted / system theme before the first paint so there is no flash.
applyTheme(resolveInitialTheme())
initializeAdminLocale()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
)
