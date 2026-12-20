'use client';

import { usePatientRecommendations } from '@/features/patient-profile/hooks/usePatientProfile';
import { cn } from '@/lib/utils/cn';
import { patientTokens } from '../../styles/patient-tokens';
import { DashboardHeader } from './DashboardHeader';
import { OverviewCards } from './OverviewCards';
import { PreviousVisits } from './PreviousVisits';
import { RecentActivity } from './RecentActivity';
import { RecommendedProviders } from './RecommendedProviders';
import { RecommendedServices } from './RecommendedServices';
import { WelcomePanel } from './WelcomePanel';

/**
 * The patient dashboard: search and actions, a personal welcome with what to do next and quick links, the live
 * state of requests, visits and messages, then services and providers suggested from the patient's profile, and
 * recent activity.
 */
export function DashboardView() {
  const recommendations = usePatientRecommendations();
  return (
    <div className={cn('pt-stagger flex flex-col gap-5 rounded-3xl p-4 sm:p-5 lg:p-5', patientTokens.mainCard)}>
      <DashboardHeader />
      <WelcomePanel />
      <OverviewCards />
      <RecommendedServices query={recommendations} />
      <RecommendedProviders query={recommendations} />
      <div className="pt-stagger grid grid-cols-1 gap-5 lg:grid-cols-12">
        <RecentActivity className="lg:col-span-5" />
        <PreviousVisits className="lg:col-span-7" />
      </div>
    </div>
  );
}
