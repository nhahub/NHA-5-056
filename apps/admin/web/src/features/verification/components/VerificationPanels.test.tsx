import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { setAdminLocale } from '@/features/services/i18n';
import { IdentityAiReviewPanel } from './IdentityAiReviewPanel';
import { DocumentAdvisoryPanel } from './DocumentAdvisoryPanel';

afterEach(() => { cleanup(); setAdminLocale('en'); });
describe('advisory review panels', () => {
  it('does not render stale identity checks', () => {
    render(<IdentityAiReviewPanel review={{state:'stale',checks:{face_match:'pass'}}} onRefresh={vi.fn()} refreshing={false}/>);
    expect(screen.getByText('Evidence changed')).toBeInTheDocument();
    expect(screen.queryByText('Face comparison')).not.toBeInTheDocument();
  });
  it('does not present document authenticity as verified, even if a result claims pass', () => {
    render(<DocumentAdvisoryPanel review={{state:'completed',checks:{quality:'pass',ocr:'pass',nameMatch:'review',classification:'review',authenticity:'pass'}}} suggestedLabel="Degree"/>);
    expect(screen.getByText('Issuer authenticity').parentElement).toHaveTextContent('Not checked');
    expect(screen.getByText('Degree')).toBeInTheDocument();
  });
  it('supports Arabic manual fallback', () => {
    setAdminLocale('ar'); render(<DocumentAdvisoryPanel review={{state:'unavailable'}}/>);
    expect(screen.getByText('مراجعة يدوية')).toBeInTheDocument();
    expect(screen.queryByText('مطابقة الاسم')).not.toBeInTheDocument();
  });
});
