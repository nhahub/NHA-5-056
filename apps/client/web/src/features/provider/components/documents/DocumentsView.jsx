'use client';

import { useTranslations } from 'next-intl';
import { accentTags } from '../common/accent';
import { PageHeader } from '../common/PageHeader';
import { StepGate } from '../setup/steps/StepGate';
import { DocumentsPanel } from './DocumentsPanel';

/** /provider/documents — renew or replace documents after setup. */
export function DocumentsView() {
  const t = useTranslations('provider.documents');
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} />
      <StepGate>{() => <DocumentsPanel />}</StepGate>
    </div>
  );
}
