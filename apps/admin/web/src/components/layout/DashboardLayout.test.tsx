/**
 * src/components/layout/DashboardLayout.test.tsx
 * ------------------------------------------------------------------
 * Shell behaviour: skip link, focus management and the sign-out action.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderWithAuth } from '@/test/utils'
import type { AuthContextValue } from '@/contexts/AuthContext.types'
import type { Staff } from '@/types/auth'

import { StaffProfilePage } from '@/features/profile/pages/StaffProfilePage'

import { DashboardLayout } from './DashboardLayout'

const owner: Staff = {
  id: 'staff-1',
  name: 'Khaled',
  email: 'khaled@tabibigo.com',
  role: 'owner',
  permissions: [],
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  mfaEnabled: true,
}

function renderLayout(auth?: Partial<AuthContextValue>, initialEntries = ['/']) {
  return renderWithAuth(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/" element={<DashboardLayout />}>
          <Route index element={<h1>Dashboard</h1>} />
          <Route path="dashboard" element={<h1>Dashboard Overview</h1>} />
          <Route path="providers" element={<h1>Providers Page</h1>} />
          <Route path="providers/:applicationId" element={<h1>Provider Details</h1>} />
          <Route path="patients" element={<h1>Patients Page</h1>} />
          <Route path="finance" element={<h1>Finance Page</h1>} />
          <Route path="finance/reports" element={<h1>Finance Reports Page</h1>} />
          <Route path="finance/balances" element={<h1>Provider Balances Page</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
    { auth },
  )
}

describe('DashboardLayout', () => {
  // The sidebar remembers collapsed/expanded in localStorage; start every test expanded.
  beforeEach(() => window.localStorage.clear())

  it('exposes the skip link as the first focusable element, targeting the main region', async () => {
    const user = userEvent.setup()
    renderLayout()

    const skipLink = screen.getByRole('link', { name: /skip to main content/i })

    await user.tab()
    expect(skipLink).toHaveFocus()
    expect(skipLink).toHaveAttribute('href', '#main-content')

    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'main-content')
    expect(main).toHaveAttribute('tabindex', '-1')
  })

  it('shows the signed-in staff member and their role label', () => {
    renderLayout({ user: owner, token: 'token' })

    expect(screen.getAllByText('Khaled')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Owner')[0]).toBeInTheDocument()
  })

  it('searches navigation items and collapses navigation groups', async () => {
    const user = userEvent.setup()
    renderLayout({ user: owner, token: 'token' })

    const search = screen.getByRole('searchbox', { name: 'Search navigation' })
    await user.type(search, 'patients')

    expect(screen.getAllByRole('link', { name: 'Patients' })).toHaveLength(2)
    const panelNavigation = screen.getByRole('navigation', { name: 'Console modules' })
    expect(within(panelNavigation).queryAllByRole('link', { name: 'Dashboard' })).toHaveLength(0)

    await user.clear(search)
    const financeGroup = screen.getByRole('button', { name: 'Finance' })
    expect(financeGroup).toHaveAttribute('aria-expanded', 'true')

    await user.click(financeGroup)
    expect(financeGroup).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('link', { name: 'Provider Balances' })).not.toBeInTheDocument()
  })

  it('keeps one logo in expanded mode and synchronizes rail and panel active routes', async () => {
    const user = userEvent.setup()
    renderLayout({ user: owner, token: 'token' }, ['/providers/application-123'])

    const sidebar = screen.getByRole('complementary', { name: 'Console navigation' })
    const rail = sidebar.querySelector('.sidebar-rail')
    expect(within(sidebar).getAllByRole('link', { name: 'Tabibi Go Console — go to Home' })).toHaveLength(1)
    expect(rail?.querySelector('button .tg-brand-logo')).not.toBeInTheDocument()

    const providerLinks = within(sidebar).getAllByRole('link', { name: 'Providers' })
    expect(providerLinks).toHaveLength(2)
    providerLinks.forEach((link) => expect(link).toHaveAttribute('aria-current', 'page'))

    await user.click(providerLinks[0])
    expect(screen.getByRole('heading', { name: 'Providers Page' })).toBeInTheDocument()

    const patientLinks = within(sidebar).getAllByRole('link', { name: 'Patients' })
    expect(patientLinks).toHaveLength(2)
    await user.click(patientLinks[0])
    expect(screen.getByRole('heading', { name: 'Patients Page' })).toBeInTheDocument()
    patientLinks.forEach((link) => expect(link).toHaveAttribute('aria-current', 'page'))
    providerLinks.forEach((link) => expect(link).not.toHaveAttribute('aria-current', 'page'))

    await user.click(screen.getAllByRole('link', { name: 'Finance Overview' })[0])
    expect(screen.getByRole('heading', { name: 'Finance Page' })).toBeInTheDocument()
    expect(within(sidebar).getAllByRole('link', { name: 'Finance Overview' })).toHaveLength(2)
    expect(
      within(sidebar)
        .getAllByRole('link', { name: 'Finance Overview' })
        .every((link) => link.getAttribute('aria-current') === 'page'),
    ).toBe(true)

    await user.click(within(sidebar).getByRole('button', { name: 'Collapse navigation panel' }))
    expect(rail?.querySelector('button .tg-brand-logo')).toBeInTheDocument()
    expect(
      within(sidebar).queryByRole('link', { name: 'Tabibi Go Console — go to Home' }),
    ).not.toBeInTheDocument()

    await user.click(within(sidebar).getByRole('button', { name: 'Expand navigation panel' }))
    expect(rail?.querySelector('button .tg-brand-logo')).not.toBeInTheDocument()
    expect(
      within(sidebar).getByRole('link', { name: 'Tabibi Go Console — go to Home' }),
    ).toBeInTheDocument()
  })

  it('highlights the Finance rail and the deepest matching child on direct nested routes', () => {
    renderLayout({ user: owner, token: 'token' }, ['/finance/reports'])

    const sidebar = screen.getByRole('complementary', { name: 'Console navigation' })
    const financeLinks = within(sidebar).getAllByRole('link', { name: 'Finance Overview' })
    expect(financeLinks[0]).toHaveAttribute('aria-current', 'page')
    expect(financeLinks[1]).not.toHaveAttribute('aria-current', 'page')
    expect(within(sidebar).getByRole('link', { name: 'Reports' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(sidebar).getByRole('button', { name: 'Finance' })).toHaveClass('text-primary')
  })

  it('opens the authenticated Staff Profile without remounting the dashboard shell', async () => {
    const user = userEvent.setup()
    renderWithAuth(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route index element={<h1>Dashboard</h1>} />
            <Route path="/profile" element={<StaffProfilePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
      { auth: { user: owner, token: 'token' } },
    )

    const sidebar = screen.getByRole('complementary', { name: 'Console navigation' })
    const header = screen.getByRole('banner')

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Profile' }))

    expect(screen.getByRole('heading', { name: 'Staff Profile' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: owner.name })).toBeInTheDocument()
    expect(screen.getByText(owner.email)).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Console navigation' })).toBe(sidebar)
    expect(screen.getByRole('banner')).toBe(header)
  })

  it('calls logout when the sign-out button is activated', async () => {
    const user = userEvent.setup()
    const logout = vi.fn().mockResolvedValue(undefined)
    renderLayout({ user: owner, token: 'token', logout })

    await user.click(screen.getByRole('button', { name: /sign out/i }))

    expect(logout).toHaveBeenCalledTimes(1)
  })
})
