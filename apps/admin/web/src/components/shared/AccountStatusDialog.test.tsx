import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setAdminLocale } from '@/features/services/i18n'
import { AccountStatusDialog } from './AccountStatusDialog'

afterEach(() => setAdminLocale('en'))

describe('AccountStatusDialog', () => {
  it('needs a 5+ character reason, sends it trimmed and closes when saved', async () => {
    const onConfirm = vi.fn().mockResolvedValue(null)
    const onOpenChange = vi.fn()
    render(<AccountStatusDialog open onOpenChange={onOpenChange} active kind="patient" name="Mona Adel" onConfirm={onConfirm} />)

    expect(screen.getByRole('heading', { name: "Suspend Mona Adel's account?" })).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Suspend account' })
    const reason = screen.getByLabelText('Reason (saved in the audit log)')
    fireEvent.change(reason, { target: { value: 'abc' } })
    expect(submit).toBeDisabled()
    fireEvent.change(reason, { target: { value: '  Repeated verbal abuse  ' } })
    expect(submit).toBeEnabled()
    fireEvent.click(submit)
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('Repeated verbal abuse'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('keeps the dialog open and shows the error when the change fails; Arabic wording for reactivation', async () => {
    act(() => setAdminLocale('ar'))
    const onConfirm = vi.fn().mockResolvedValue('تعذر حفظ التغيير')
    const onOpenChange = vi.fn()
    render(<AccountStatusDialog open onOpenChange={onOpenChange} active={false} kind="provider" name="سارة" onConfirm={onConfirm} />)
    fireEvent.change(screen.getByLabelText('السبب (يُحفظ في سجل التدقيق)'), { target: { value: 'لم يثبت التحقيق وجود مخالفة' } })
    fireEvent.click(screen.getByRole('button', { name: 'تفعيل الحساب' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('تعذر حفظ التغيير')
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })
})
