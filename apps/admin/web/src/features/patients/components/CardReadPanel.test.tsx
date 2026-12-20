import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { setAdminLocale } from '@/features/services/i18n';
import { CardReadPanel } from './CardReadPanel';
import type { PatientCardRead } from '../types';

const read: PatientCardRead = {
  birthDate: '1990-05-15', gender: 'male', nationalIdLast4: '4717', cardExpiresAt: '2031-05-14',
  cardExpired: false, otherAccounts: 0, matches: { birthDate: true, gender: true },
};

afterEach(() => { cleanup(); setAdminLocale('en'); });

describe('ID card read beside the profile', () => {
  it('shows matching details without warnings, and only the last 4 digits', () => {
    render(<CardReadPanel read={read} profile={{ dateOfBirth: '1990-05-15', gender: 'male' }} />);
    expect(screen.getByText('No differences')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Matches the profile')).toHaveLength(2);
    expect(screen.getByText('•••• 4717')).toBeInTheDocument();
    expect(screen.queryByText(/differs/)).not.toBeInTheDocument();
  });

  it('highlights every difference, an expired card and a reused ID number', () => {
    render(<CardReadPanel
      read={{ ...read, cardExpiresAt: '2025-03-01', cardExpired: true, otherAccounts: 2, matches: { birthDate: false, gender: false } }}
      profile={{ dateOfBirth: '1999-01-01', gender: 'female' }} />);
    expect(screen.getByText('4 to check')).toBeInTheDocument();
    expect(screen.getByText('Birth date on the ID differs from the profile')).toBeInTheDocument();
    expect(screen.getByText('Gender on the ID differs from the profile')).toBeInTheDocument();
    expect(screen.getByText('The ID card looks expired')).toBeInTheDocument();
    expect(screen.getByText('The same ID number was uploaded on another account (2)')).toBeInTheDocument();
  });

  it('renders nothing when nothing was read, and speaks Arabic', () => {
    const { container } = render(<CardReadPanel read={null} profile={null} />);
    expect(container).toBeEmptyDOMElement();
    setAdminLocale('ar');
    render(<CardReadPanel read={{ ...read, matches: { birthDate: false, gender: true } }} profile={{ dateOfBirth: '1999-01-01', gender: 'male' }} />);
    expect(screen.getByText('المقروء من البطاقة')).toBeInTheDocument();
    expect(screen.getByText('تاريخ الميلاد في البطاقة مختلف عن الملف')).toBeInTheDocument();
  });
});
