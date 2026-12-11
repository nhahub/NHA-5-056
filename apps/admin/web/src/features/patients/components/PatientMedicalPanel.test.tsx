import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { PatientMedicalResponse } from '../types'
import { PatientMedicalPanel } from './PatientMedicalPanel'

const state: { data: PatientMedicalResponse | undefined } = { data: undefined }
vi.mock('../api/endpoints', () => ({
  useGetPatientMedicalQuery: () => ({ data: state.data, isLoading: false, error: undefined, refetch: vi.fn() }),
  useReviewPatientMedicalMutation: () => [vi.fn(), { isLoading: false }],
}))

const medical = (overrides = {}) => ({
  careNeeds: [{ code: 'wound_care', nameAr: 'غيار على الجروح', nameEn: 'Wound care' }],
  conditions: [], chronicDiseases: ['Diabetes'], currentProblems: '', specialCareNeeds: '', surgeries: [],
  allergies: ['Penicillin'], medications: [], mobility: { level: 'wheelchair' as const, notes: '' }, notes: '',
  none: { allergies: false, medications: true, chronicDiseases: false, surgeries: false }, shareWithProviders: true,
  updatedAt: '2026-12-01T10:00:00.000Z', source: 'patient' as const, review: null, ...overrides,
})

describe('PatientMedicalPanel', () => {
  beforeEach(() => { state.data = undefined })

  it('calls out allergies, tells staff the read is audited and offers the review', () => {
    state.data = { provided: true, medical: medical() }
    render(<PatientMedicalPanel patientId="p1" />)
    expect(screen.getByRole('note')).toHaveTextContent('Penicillin')
    expect(screen.getByText(/recorded in the audit log/)).toBeInTheDocument()
    expect(screen.getByText('Wound care')).toBeInTheDocument()
    expect(screen.getByText('Takes no medications')).toBeInTheDocument()
    expect(screen.getByText('Written by the patient')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark as medically reviewed' })).toBeInTheDocument()
  })

  it('shows a current review without offering another one, and an empty state', () => {
    state.data = { provided: true, medical: medical({ source: 'reviewed', review: { at: '2026-12-02T10:00:00.000Z', byName: 'Dr. Hala', note: null, current: true } }) }
    const { unmount } = render(<PatientMedicalPanel patientId="p1" />)
    expect(screen.getByText('Medically reviewed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as medically reviewed' })).not.toBeInTheDocument()
    unmount()
    state.data = { provided: false, medical: null }
    render(<PatientMedicalPanel patientId="p1" />)
    expect(screen.getByText('The patient has not added medical information yet.')).toBeInTheDocument()
  })
})
