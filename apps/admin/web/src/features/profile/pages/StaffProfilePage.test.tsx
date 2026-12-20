import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router';
import { screen } from '@testing-library/react';

import { renderWithAuth } from '@/test/utils';
import type { Staff } from '@/types/auth';
import { StaffProfilePage } from './StaffProfilePage';

const owner: Staff = {
  id: '507f1f77bcf86cd799439099',
  name: 'Khaled Owner',
  email: 'owner@example.com',
  role: 'owner',
  permissions: ['providers', 'patients'],
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:00:00.000Z',
  lastLoginAt: '2026-11-28T10:00:00.000Z',
  mfaEnabled: true,
  status: 'active',
};

describe('StaffProfilePage', () => {
  it('shows the authenticated Staff account instead of provider professional data', () => {
    renderWithAuth(
      <MemoryRouter>
        <StaffProfilePage />
      </MemoryRouter>,
      { auth: { user: owner } },
    );

    expect(screen.getByRole('heading', { name: 'Staff Profile' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Khaled Owner' })).toBeInTheDocument();
    expect(screen.getByText('owner@example.com')).toBeInTheDocument();
    expect(screen.getByText('507f1f77bcf86cd799439099')).toBeInTheDocument();
    expect(screen.getAllByText('Owner')).toHaveLength(2);
    expect(screen.getByText('Providers')).toBeInTheDocument();
    expect(screen.getByText('Enabled')).toBeInTheDocument();
    expect(screen.queryByText('Biography')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
