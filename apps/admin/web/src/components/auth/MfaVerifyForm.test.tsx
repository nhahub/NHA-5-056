/**
 * src/components/auth/MfaVerifyForm.test.tsx
 * ------------------------------------------------------------------
 * Keyboard behaviour and state checks for the two-factor verification step.
 */

import { describe, expect, it, vi } from 'vitest'
import { renderWithAuth } from '@/test/utils'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MfaVerifyForm } from './MfaVerifyForm'

describe('MfaVerifyForm', () => {
  it('renders the card title as the page-level heading', () => {
    renderWithAuth(<MfaVerifyForm />)

    expect(
      screen.getByRole('heading', { level: 1, name: /two-factor authentication/i }),
    ).toBeInTheDocument()
  })

  it('advances focus while typing and steps back on Backspace', async () => {
    const user = userEvent.setup()
    renderWithAuth(<MfaVerifyForm />)

    const first = screen.getByLabelText('Digit 1')
    await user.click(first)
    await user.keyboard('1')

    expect(first).toHaveValue('1')
    expect(screen.getByLabelText('Digit 2')).toHaveFocus()

    await user.keyboard('{Backspace}')
    expect(first).toHaveFocus()
  })

  it('spreads a pasted code across all six inputs', async () => {
    const user = userEvent.setup()
    renderWithAuth(<MfaVerifyForm />)

    await user.click(screen.getByLabelText('Digit 1'))
    await user.paste('123456')

    expect(screen.getByLabelText('Digit 1')).toHaveValue('1')
    expect(screen.getByLabelText('Digit 6')).toHaveValue('6')
  })

  it('switches between the authenticator and recovery-code inputs', async () => {
    const user = userEvent.setup()
    renderWithAuth(<MfaVerifyForm />)

    await user.click(screen.getByRole('button', { name: /use a recovery code/i }))
    expect(screen.getByLabelText('Recovery code')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /use an authenticator code/i }))
    expect(screen.getByLabelText('Digit 1')).toBeInTheDocument()
  })

  it('blocks submission and announces an error when the code is incomplete', async () => {
    const user = userEvent.setup()
    const verifyMfa = vi.fn().mockResolvedValue(undefined)
    renderWithAuth(<MfaVerifyForm />, { auth: { verifyMfa } })

    await user.click(screen.getByRole('button', { name: /^verify$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/6-digit code/i)
    expect(verifyMfa).not.toHaveBeenCalled()
  })

  it('shows the expired state with a way back to sign in once the window closes', () => {
    vi.useFakeTimers()
    try {
      renderWithAuth(<MfaVerifyForm />)

      act(() => {
        vi.advanceTimersByTime(300_000)
      })

      expect(screen.getByRole('alert')).toHaveTextContent(/expired/i)
      expect(screen.getByRole('button', { name: /back to sign in/i })).toBeInTheDocument()
      expect(screen.queryByLabelText('Digit 1')).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
