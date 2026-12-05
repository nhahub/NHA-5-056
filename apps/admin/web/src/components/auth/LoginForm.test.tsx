/**
 * src/components/auth/LoginForm.test.tsx
 * ------------------------------------------------------------------
 * Interaction and accessibility checks for the sign-in form.
 */

import { describe, expect, it, vi } from 'vitest'
import { renderWithAuth } from '@/test/utils'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { LoginForm } from './LoginForm'

describe('LoginForm', () => {
  it('renders the card title as the page-level heading', () => {
    renderWithAuth(<LoginForm />)

    expect(
      screen.getByRole('heading', { level: 1, name: /admin sign in/i }),
    ).toBeInTheDocument()
  })

  it('puts email, password and the visibility toggle in the keyboard tab order', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    await user.tab()
    expect(screen.getByLabelText('Email')).toHaveFocus()

    await user.tab()
    expect(screen.getByLabelText('Password')).toHaveFocus()

    // Regression guard: the toggle used to have tabIndex={-1} and could not be reached.
    await user.tab()
    expect(screen.getByRole('button', { name: /show password/i })).toHaveFocus()
  })

  it('toggles the password visibility from the keyboard and reflects state with aria-pressed', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    const password = screen.getByLabelText('Password')
    const toggle = screen.getByRole('button', { name: /show password/i })

    expect(password).toHaveAttribute('type', 'password')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    toggle.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('associates validation messages with their fields', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    await user.click(screen.getByRole('button', { name: /sign in/i }))

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAttribute('aria-describedby', 'email-error')
    expect(document.getElementById('email-error')).toHaveTextContent('Email is required')

    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAttribute('aria-describedby', 'password-error')
    expect(document.getElementById('password-error')).toHaveTextContent('Password is required')
  })

  it('submits the entered credentials through the auth context', async () => {
    const user = userEvent.setup()
    const login = vi.fn().mockResolvedValue(undefined)
    renderWithAuth(<LoginForm />, { auth: { login } })

    await user.type(screen.getByLabelText('Email'), 'admin@tabibigo.com')
    await user.type(screen.getByLabelText('Password'), 'secret123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('admin@tabibigo.com', 'secret123'),
    )
  })
})
