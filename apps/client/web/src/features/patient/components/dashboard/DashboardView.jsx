'use client';

import { cn } from '@/lib/utils/cn';
import { patientTokens } from '../../styles/patient-tokens';
import { DashboardHeader } from './DashboardHeader';
import { HeroBanner } from './HeroBanner';
import { OverviewCards } from './OverviewCards';
import { PreviousVisits } from './PreviousVisits';
import { RecentActivity } from './RecentActivity';

/** The patient dashboard: top row, 4 overview cards, hero banner, then recent activity and previous visits. */
export function DashboardView() {
  return (
    <div className={cn('pt-stagger flex flex-col gap-5 rounded-3xl p-4 sm:p-5 lg:p-5', patientTokens.mainCard)}>
      <DashboardHeader />
      <OverviewCards />
      <HeroBanner />
      <div className="pt-stagger grid grid-cols-1 gap-5 lg:grid-cols-12">
        <RecentActivity className="lg:col-span-5" />
        <PreviousVisits className="lg:col-span-7" />
      </div>
    </div>
  );
}
