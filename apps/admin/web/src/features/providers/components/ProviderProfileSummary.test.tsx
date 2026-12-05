import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';

import { ProviderProfileSummary } from './ProviderProfileSummary';
import type { ProviderProfile } from '../types';

const provider: ProviderProfile = {
  id: '507f1f77bcf86cd799439012',
  professionId: '507f1f77bcf86cd799439013',
  fullName: 'Sara Ahmed',
  bio: 'Experienced home-care nurse.',
  yearsOfExperience: 7,
  education: [{ degree: 'BSc Nursing', institution: 'Cairo University', year: 2018 }],
  certifications: [{ name: 'BLS', issuer: 'Egyptian Red Crescent', year: 2025 }],
  serviceArea: { governorates: ['Cairo', 'Giza'], radiusKm: 25 },
  availability: { weeklySlots: [{ day: 1, from: '09:00', to: '13:00' }] },
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
};

describe('ProviderProfileSummary', () => {
  it('shows submitted professional information without edit controls', () => {
    render(<ProviderProfileSummary provider={provider} />);

    expect(screen.getByRole('heading', { name: 'Submitted professional profile' })).toBeInTheDocument();
    expect(screen.getByText('Sara Ahmed')).toBeInTheDocument();
    expect(screen.getByText('Experienced home-care nurse.')).toBeInTheDocument();
    expect(screen.getByText(/Cairo University/)).toBeInTheDocument();
    expect(screen.getByText(/Egyptian Red Crescent/)).toBeInTheDocument();
    expect(screen.getByText('Cairo')).toBeInTheDocument();
    expect(screen.getByText('Giza')).toBeInTheDocument();
    expect(screen.getByText(/09:00\s*–\s*13:00/)).toBeInTheDocument();
    expect(screen.getByText('Read-only')).toBeInTheDocument();

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
