import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PatientDetail as PatientDetailType } from '../types'
import { PatientDetail } from './PatientDetail'

vi.mock('../api/endpoints', () => ({
  useSetPatientAccountMutation: () => [vi.fn()],
  useGetPatientMedicalQuery: () => ({ data: { provided: false, medical: null }, isLoading: false, error: undefined, refetch: vi.fn() }),
  useReviewPatientMedicalMutation: () => [vi.fn(), { isLoading: false }],
}))

const patient = (canView: boolean): PatientDetailType => ({
  id: 'p1', fullName: 'Mona Adel', gender: 'female', identityStatus: 'verified', createdAt: '2026-11-01T10:00:00.000Z',
  user: { id: 'u1', phoneMasked: '+2010*****678', isActive: true, phoneVerified: true, email: null },
  dateOfBirth: '1980-05-01', location: { governorate: 'Alexandria', area: 'Smouha' }, photoUrl: null, preferredLanguage: 'ar',
  emergencyContact: { name: 'Ali Adel', relation: 'son', phoneMasked: '+2011*****334' },
  medical: { provided: true, updatedAt: '2026-12-01T10:00:00.000Z', canView }, verifications: [],
} as unknown as PatientDetailType)

describe('PatientDetail', () => {
  it('shows language, emergency contact and the suspend action; no medical tab without the permission', () => {
    render(<PatientDetail patient={patient(false)} isLoading={false} error={undefined} onRetry={() => {}} />)
    expect(screen.getByText('Arabic')).toBeInTheDocument()
    expect(screen.getByText('+2011*****334')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Suspend account' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Medical' })).not.toBeInTheDocument()
  })

  it('opens the medical tab for staff with the medical permission', () => {
    render(<PatientDetail patient={patient(true)} isLoading={false} error={undefined} onRetry={() => {}} />)
    const tab = screen.getByRole('tab', { name: 'Medical' })
    fireEvent.mouseDown(tab)
    fireEvent.click(tab)
    expect(screen.getByText('The patient has not added medical information yet.')).toBeInTheDocument()
  })
})
