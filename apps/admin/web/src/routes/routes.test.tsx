/**
 * src/routes/routes.test.tsx
 * ------------------------------------------------------------------
 * Unit tests for the feature-based routing architecture.
 */

import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router'
import { screen } from '@testing-library/react'

import { renderWithAuth } from '@/test/utils'
import { AppRoutes, ROUTES } from './index'
import { authRoutes } from './auth.routes'
import { dashboardRoutes } from './dashboard.routes'
import { financeRoutes } from './finance.routes'
import { providersRoutes } from './providers.routes'
import { patientsRoutes } from './patients.routes'
import { servicesRoutes } from './services.routes'
import { bookingsRoutes } from './bookings.routes'
import { staffRoutes } from './staff.routes'
import { auditLogsRoutes } from './audit-logs.routes'
import { profileRoutes } from './profile.routes'

describe('Routes Architecture', () => {
  it('exports all dedicated feature route definitions', () => {
    expect(authRoutes).toBeDefined()
    expect(dashboardRoutes).toBeDefined()
    expect(financeRoutes).toBeDefined()
    expect(providersRoutes).toBeDefined()
    expect(patientsRoutes).toBeDefined()
    expect(servicesRoutes).toBeDefined()
    expect(bookingsRoutes).toBeDefined()
    expect(staffRoutes).toBeDefined()
    expect(auditLogsRoutes).toBeDefined()
    expect(profileRoutes).toBeDefined()
  })

  it('contains valid centralized route path definitions', () => {
    expect(ROUTES.login).toBe('/login')
    expect(ROUTES.root).toBe('/')
    expect(ROUTES.dashboard).toBe('/dashboard')
    expect(ROUTES.profile).toBe('/profile')
    expect(ROUTES.finance.root).toBe('/finance')
    expect(ROUTES.finance.balances).toBe('/finance/balances')
    expect(ROUTES.finance.ledger).toBe('/finance/ledger')
    expect(ROUTES.finance.topups).toBe('/finance/topups')
    expect(ROUTES.finance.commission).toBe('/finance/commission')
    expect(ROUTES.finance.reconciliation).toBe('/finance/reconciliation')
    expect(ROUTES.finance.reports).toBe('/finance/reports')
    expect(ROUTES.providers).toBe('/providers')
    expect(ROUTES.patients).toBe('/patients')
    expect(ROUTES.services).toBe('/services')
    expect(ROUTES.bookings).toBe('/bookings')
    expect(ROUTES.staff).toBe('/staff')
    expect(ROUTES.auditLogs).toBe('/audit-logs')
  })

  it('renders login entry when navigating to /login without an active session', async () => {
    renderWithAuth(
      <MemoryRouter initialEntries={[ROUTES.login]}>
        <AppRoutes />
      </MemoryRouter>,
      {
        auth: {
          user: null,
          token: null,
          isLoading: false,
          mfaRequired: false,
          mfaSetupRequired: false,
        },
      },
    )

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })
})
