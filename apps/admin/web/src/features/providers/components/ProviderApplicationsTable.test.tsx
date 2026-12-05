import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';

import { ProviderApplicationsTable } from './ProviderApplicationsTable';
import type { ProviderApplication } from '../types';

vi.mock('@/features/professions/hooks/useProfessions', () => ({
  useProfessions: () => ({ professions: [] }),
}));

vi.mock('../hooks/useProviders', () => ({
  PROVIDER_APPLICATION_STATUS_FILTERS: [],
  getStatusBadgeVariant: () => 'outline',
  useProviderApplications: () => ({
    applications: [
      {
        id: '507f1f77bcf86cd799439011',
        providerId: {
          id: '507f1f77bcf86cd799439012',
          fullName: 'Sara Ahmed',
          userId: { email: 'sara@example.com', phone: '+201000000000' },
        },
        professionId: '507f1f77bcf86cd799439013',
        status: 'under_review',
        createdAt: '2026-11-01T10:00:00.000Z',
      } satisfies ProviderApplication,
    ],
    total: 1,
    currentPage: 1,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

describe('ProviderApplicationsTable navigation', () => {
  it('opens provider review in the same SPA tab and preserves list filters', async () => {
    const user = userEvent.setup();
    const search = '?status=under_review&page=2';

    render(
      <MemoryRouter initialEntries={[`/providers${search}`]}>
        <Routes>
          <Route
            path="/providers"
            element={<ProviderApplicationsTable filters={{ page: 2, limit: 20 }} onFiltersChange={vi.fn()} />}
          />
          <Route path="/providers/:applicationId" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    const reviewLink = screen.getByRole('link', { name: "Review Sara Ahmed's application" });
    expect(reviewLink).not.toHaveAttribute('target');
    expect(reviewLink).toHaveAttribute('href', `/providers/507f1f77bcf86cd799439011${search}`);

    await user.click(reviewLink);

    expect(screen.getByTestId('location')).toHaveTextContent(
      `/providers/507f1f77bcf86cd799439011${search}`,
    );
  });
});
