import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackPage } from './FeedbackPage'

const calls = vi.hoisted(() => ({ get: [] as string[], patch: [] as { url: string; body: unknown }[], row: null as unknown }))
vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn(async (url: string) => {
      calls.get.push(url)
      if (url.startsWith('/feedback/reports/')) return { status: 'success', data: calls.row }
      return { status: 'success', data: { items: [], total: 0, page: 1, limit: 20, counts: [] } }
    }),
    patch: vi.fn(async (url: string, body: unknown) => { calls.patch.push({ url, body }); return { status: 'success', data: calls.row } }),
  },
}))

const REPORTER = 'a'.repeat(24)
const REPORTED = 'b'.repeat(24)

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/complaints" element={<FeedbackPage mode="reports" />} />
        <Route path="/complaints/:id" element={<FeedbackPage mode="reports" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Reports & complaints (two-way)', () => {
  beforeEach(() => {
    calls.get.length = 0
    calls.patch.length = 0
    calls.row = {
      _id: 'c'.repeat(24), bookingId: 'd'.repeat(24), createdAt: '2026-12-01T10:00:00.000Z',
      reporterName: 'Dr. Sara', reporterRole: 'provider', reporterUserId: REPORTER,
      reportedName: 'Mona Adel', reportedRole: 'patient', reportedUserId: REPORTED,
      category: 'verbal_abuse', description: 'Shouted during the visit', status: 'under_review',
      resolution: { outcome: 'warning_issued', summary: 'Warned in writing', at: '2026-12-02T10:00:00.000Z' },
      events: [{ _id: 'e1', type: 'admin_action', actorId: 'staff', actorRole: 'staff', audience: 'internal', text: 'Called both sides', outcome: 'booking_reviewed', createdAt: '2026-12-01T12:00:00.000Z' }],
    }
  })

  it('a case shows both sides with links to their other reports, the resolution and recorded outcomes', async () => {
    renderAt(`/complaints/${'c'.repeat(24)}`)
    expect(await screen.findByText('Shouted during the visit')).toBeInTheDocument()
    expect(screen.getByText('Verbal abuse')).toBeInTheDocument()
    expect(screen.getByText(/Resolution · Warning issued/)).toBeInTheDocument()
    expect(screen.getByText(/Administrative action · Internal · Booking reviewed/)).toBeInTheDocument()
    const about = screen.getByRole('link', { name: 'All reports about this person' })
    expect(about.getAttribute('href')).toContain(`reportedUserId=${REPORTED}`)
    expect(screen.getByRole('link', { name: 'All reports by this person' }).getAttribute('href')).toContain(`reporterUserId=${REPORTER}`)
  })

  it('an administrative action cannot be saved without its outcome, and is sent with it', async () => {
    renderAt(`/complaints/${'c'.repeat(24)}`)
    await screen.findByText('Shouted during the visit')
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'admin_action' } })
    fireEvent.change(screen.getByLabelText('Message or reason'), { target: { value: 'Written warning sent to the patient' } })
    const save = screen.getByRole('button', { name: 'Save action' })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Outcome'), { target: { value: 'warning_issued' } })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    await waitFor(() => expect(calls.patch).toHaveLength(1))
    expect(calls.patch[0].body).toEqual({ action: 'admin_action', status: '', audience: 'reporter', text: 'Written warning sent to the patient', outcome: 'warning_issued' })
  })

  it('the list can be narrowed to one person from a case and cleared again', async () => {
    renderAt(`/complaints?reportedUserId=${REPORTED}&name=Mona%20Adel`)
    await waitFor(() => expect(calls.get.some((url) => url.includes(`reportedUserId=${REPORTED}`))).toBe(true))
    const chip = screen.getByText('Mona Adel').closest('p')!
    expect(chip).toHaveTextContent('Reports about')
    fireEvent.click(within(chip).getByRole('button', { name: 'Clear this filter' }))
    await waitFor(() => expect(screen.queryByText('Reports about')).not.toBeInTheDocument())
    expect(calls.get.at(-1)).not.toContain('reportedUserId')
  })
})
