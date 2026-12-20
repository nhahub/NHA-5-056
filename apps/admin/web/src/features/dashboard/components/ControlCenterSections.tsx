
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/ControlCenterSections.tsx
 * ------------------------------------------------------------------
 * The module-by-module cards of the dashboard overview: four quick stats and a
 * card per backend dashboard section (providers, assessments, patients,
 * services, balance, commission, bookings, staff, recent activity).
 *
 * Every figure comes from `useDashboard()` (the real control-center service);
 * a section the signed-in role may not see renders as "Unable to load data".
 *
 * The page header lives in the page (`DashboardOverview`), not here.
 */

import * as React from 'react'
import { Link } from 'react-router'
import {
  Calendar,
  Clock,
  CreditCard,
  Users,
  FileText,
  MessageCircle,
  TrendingUp,
  Shield,
  PackageSearch,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAccess } from '@/hooks/useAccess'
import { cn } from '@/lib/utils'
import { formatNumber, formatPiastres, formatDate } from '@/lib/format'
import { getRoleChipClasses } from '@/lib/roleIdentity'
import { ROUTES } from '@/routes/paths'

import { useDashboard } from '../hooks/useDashboard'
import { CountBadge } from './SectionCard'
import { isUnavailable } from '../types'
import type {
  ProvidersSection,
  AssessmentsSection,
  PatientsSection,
  ServicesSection,
  BalanceSection,
  CommissionSection,
  BookingsSection,
  StaffSection,
  OperationsSection,
} from '../types'

// ---------------------------------------------------------------------------
// Section metadata
// ---------------------------------------------------------------------------

const sectionMeta = {
  providers: {
    title: 'Provider Applications',
    description: 'Application review status and pending documents',
    icon: FileText,
  },
  assessments: {
    title: 'Assessments',
    description: 'Upcoming interviews and exams in the next 7 days',
    icon: Calendar,
  },
  patients: {
    title: 'Patients',
    description: 'Identity verification queue',
    icon: Users,
  },
  services: {
    title: 'Services',
    description: 'Service catalog and provider access requests',
    icon: PackageSearch,
  },
  balance: {
    title: 'Financials',
    description: 'Top-ups and provider financials',
    icon: CreditCard,
  },
  commission: {
    title: 'Commission',
    description: 'Current commission rate',
    icon: TrendingUp,
  },
  bookings: {
    title: 'Bookings',
    description: 'Booking status overview',
    icon: MessageCircle,
  },
  staff: {
    title: 'Staff',
    description: 'Team member statistics',
    icon: Shield,
  },
  operations: {
    title: 'Recent Activity',
    description: 'Recent audit log entries',
    icon: Clock,
  },
} as const

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface ControlCenterSectionsProps {
  /** Home already owns the full schedule and recent-activity feed. */
  showOperationalPreviews?: boolean
}

export function ControlCenterSections({
  showOperationalPreviews = true,
}: ControlCenterSectionsProps) {
  const { text: adminText } = useAdminTextLocale()

  const { role, hasPermission } = useAccess()
  const { sections, isLoading } = useDashboard()

  // Narrow a section out of its `| { unavailable: true }` union
  const section = <T,>(key: keyof typeof sections): T | null => {
    const value = sections[key]
    if (value && !isUnavailable(value)) return value as T
    return null
  }

  const providers = section<ProvidersSection>('providers')
  const assessments = section<AssessmentsSection>('assessments')
  const patients = section<PatientsSection>('patients')
  const services = section<ServicesSection>('services')
  const balance = section<BalanceSection>('balance')
  const commission = section<CommissionSection>('commission')
  const bookings = section<BookingsSection>('bookings')
  const staff = section<StaffSection>('staff')
  const operations = section<OperationsSection>('operations')

  const available = (key: keyof typeof sections) =>
    sections[key] !== undefined && !isUnavailable(sections[key])

  const pendingProviderApps = providers
    ? providers.applications.submitted +
      providers.applications.under_review +
      providers.applications.interview_required
    : 0

  const upcomingBookings = bookings ? bookings.open.confirmed + bookings.open.upcoming : 0

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------------ */}
      {/* Quick stats */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <QuickStatCard
          icon={FileText}
          title={adminText("Provider Apps")}
          value={pendingProviderApps}
          subtitle={adminText("Pending review")}
          clickable={hasPermission('providers')}
          href={ROUTES.providers}
        />
        <QuickStatCard
          icon={Users}
          title={adminText("Patients")}
          value={patients?.verifiedTotal ?? 0}
          subtitle={adminText("Verified patients")}
          clickable={hasPermission('patients')}
          href={ROUTES.patients}
        />
        <QuickStatCard
          icon={MessageCircle}
          title={adminText("Bookings")}
          value={upcomingBookings}
          subtitle={adminText("Upcoming bookings")}
          clickable={hasPermission('bookings')}
          href={ROUTES.bookings}
        />
        <QuickStatCard
          icon={CreditCard}
          title={adminText("Pending Top-ups")}
          value={formatPiastres(balance?.pendingTopupsAmount ?? 0)}
          subtitle={adminText("Awaiting review")}
          clickable={hasPermission('balance')}
          href={ROUTES.finance.root}
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Section grid */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Providers */}
        <DashboardSection
          title={sectionMeta.providers.title}
          description={sectionMeta.providers.description}
          icon={sectionMeta.providers.icon}
          available={available('providers')}
          loading={isLoading}
        >
          {providers && (
            <div className="space-y-4">
              <div className="grid grid-cols-5 gap-2">
                {(
                  [
                    ['submitted', 'Submitted'],
                    ['under_review', 'Under Review'],
                    ['interview_required', 'Interview'],
                    ['approved', 'Approved'],
                    ['rejected', 'Rejected'],
                  ] as const
                ).map(([key, label]) => (
                  <CountBadge
                    key={key}
                    count={providers.applications[key]}
                    label={label}
                    variant={
                      key === 'approved' ? 'success' : key === 'rejected' ? 'destructive' : 'info'
                    }
                  />
                ))}
              </div>
              {providers.pendingDocuments > 0 && (
                <div className="flex items-center justify-between rounded-md border border-warning/30 bg-warning/10 px-3 py-2">
                  <span className="text-sm text-muted-foreground">{adminText("Pending Documents")}</span>
                  <Badge variant="warning">{providers.pendingDocuments}</Badge>
                </div>
              )}
            </div>
          )}
        </DashboardSection>

        {showOperationalPreviews && (
          <DashboardSection
            title={sectionMeta.assessments.title}
            description={sectionMeta.assessments.description}
            icon={sectionMeta.assessments.icon}
            available={available('assessments')}
            loading={isLoading}
          >
            {assessments && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <CountBadge count={assessments.upcoming.length} label={adminText("Upcoming")} variant="info" />
                  {assessments.overdue > 0 && (
                    <Badge variant="destructive">{assessments.overdue} {adminText("overdue")}</Badge>
                  )}
                </div>
                {assessments.upcoming.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border-s-2 border-primary bg-muted p-2 text-sm"
                  >
                    <div className="font-medium">
                      {item.providerName || adminText("Provider")} · {item.type}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDate(item.scheduledAt)}
                    </div>
                  </div>
                ))}
                {assessments.upcoming.length === 0 && (
                  <p className="text-sm text-muted-foreground">{adminText("No upcoming assessments")}</p>
                )}
              </div>
            )}
          </DashboardSection>
        )}

        {/* Patients */}
        <DashboardSection
          title={sectionMeta.patients.title}
          description={sectionMeta.patients.description}
          icon={sectionMeta.patients.icon}
          available={available('patients')}
          loading={isLoading}
        >
          {patients && (
            <div className="grid grid-cols-3 gap-2">
              <CountBadge count={patients.pendingVerifications} label={adminText("Pending")} variant="warning" />
              <CountBadge count={patients.verifiedTotal} label={adminText("Verified")} variant="success" />
              <CountBadge count={patients.rejectedTotal} label={adminText("Rejected")} variant="destructive" />
            </div>
          )}
        </DashboardSection>

        {/* Services */}
        <DashboardSection
          title={sectionMeta.services.title}
          description={sectionMeta.services.description}
          icon={sectionMeta.services.icon}
          available={available('services')}
          loading={isLoading}
        >
          {services && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <CountBadge count={services.catalogActive} label={adminText("Active Catalog")} variant="success" />
                <CountBadge count={services.catalogInactive} label={adminText("Inactive")} variant="outline" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <CountBadge
                  count={services.accessOpen.requested}
                  label={adminText("Open Requests")}
                  variant="info"
                />
                <CountBadge
                  count={services.accessOpen.inAssessment}
                  label={adminText("In Assessment")}
                  variant="warning"
                />
                <CountBadge count={services.publishedCards} label={adminText("Published")} variant="default" />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                <span>{services.upcomingExams.length}{" " + adminText("upcoming exam(s)")}</span>
                {services.overdueExams > 0 && (
                  <Badge variant="destructive">{services.overdueExams} {adminText("overdue")}</Badge>
                )}
              </div>
            </div>
          )}
        </DashboardSection>

        {/* Balance */}
        <DashboardSection
          title={sectionMeta.balance.title}
          description={sectionMeta.balance.description}
          icon={sectionMeta.balance.icon}
          available={available('balance')}
          loading={isLoading}
        >
          {balance && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CountBadge count={balance.pendingTopups} label={adminText("Pending Top-ups")} variant="warning" />
                <span className="text-xs text-muted-foreground">
                  {formatPiastres(balance.pendingTopupsAmount)}{" " + adminText("total")}</span>
              </div>
              <CountBadge
                count={balance.providersZeroOrNegative}
                label={adminText("Zero/Negative Balance")}
                variant={balance.providersZeroOrNegative > 0 ? 'destructive' : 'success'}
              />
            </div>
          )}
        </DashboardSection>

        {/* Commission */}
        <DashboardSection
          title={sectionMeta.commission.title}
          description={sectionMeta.commission.description}
          icon={sectionMeta.commission.icon}
          available={available('commission')}
          loading={isLoading}
        >
          {commission && (
            <div className="space-y-3 text-center">
              <div className="text-3xl font-bold text-primary">{commission.percent}%</div>
              <p className="text-sm text-muted-foreground">{adminText("Commission Rate")}</p>
            </div>
          )}
        </DashboardSection>

        {/* Bookings */}
        <DashboardSection
          title={sectionMeta.bookings.title}
          description={sectionMeta.bookings.description}
          icon={sectionMeta.bookings.icon}
          available={available('bookings')}
          loading={isLoading}
        >
          {bookings && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <CountBadge count={bookings.open.confirmed} label={adminText("Confirmed")} variant="success" />
                <CountBadge count={bookings.open.upcoming} label={adminText("Upcoming")} variant="info" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <CountBadge
                  count={bookings.open.pending_provider}
                  label={adminText("Awaiting Provider")}
                  variant="warning"
                />
                <CountBadge count={bookings.open.in_progress} label={adminText("In Progress")} variant="info" />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{adminText("Last 7 days:") + " "}{bookings.completedLast7Days}{" " + adminText("completed,")}{' '}
                  {bookings.cancelledLast7Days} {adminText("cancelled")}
                </span>
                {bookings.staleOpen > 0 && (
                  <Badge variant="warning">{bookings.staleOpen}{" " + adminText("stale")}</Badge>
                )}
              </div>
            </div>
          )}
        </DashboardSection>

        {/* Staff (owner/super-admin only) */}
        {role !== 'admin' && (
          <DashboardSection
            title={sectionMeta.staff.title}
            description={sectionMeta.staff.description}
            icon={sectionMeta.staff.icon}
            available={available('staff')}
            loading={isLoading}
          >
            {staff && (
              <div className="space-y-3">
                <CountBadge count={staff.total} label={adminText("Total Staff")} variant="default" size="lg" />
                <div className="text-sm text-muted-foreground">
                  {staff.active}{" " + adminText("active,") + " "}{staff.total - staff.active} {adminText("inactive")}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['owner', 'Owner'],
                      ['super-admin', 'Super Admin'],
                      ['admin', 'Admin'],
                    ] as const
                  ).map(([roleKey, label]) => (
                    <div key={roleKey} className="text-center">
                      <Badge variant="outline" className={cn('mb-1', getRoleChipClasses(roleKey))}>
                        {staff.byRole[roleKey] ?? 0}
                      </Badge>
                      <span className="block text-xs text-muted-foreground">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </DashboardSection>
        )}

        {showOperationalPreviews && (
          <DashboardSection
            title={sectionMeta.operations.title}
            description={sectionMeta.operations.description}
            icon={sectionMeta.operations.icon}
            available={available('operations')}
            loading={isLoading}
          >
            {operations && (
              <div className="max-h-96 space-y-3 overflow-y-auto">
                {operations.latest.length > 0 ? (
                  <div className="space-y-2">
                    {operations.latest.map((item, idx) => (
                      <div
                        key={`${item.action}-${item.createdAt}-${idx}`}
                        className="flex items-start gap-3 rounded-md border-s-2 border-border bg-muted p-2"
                      >
                        <div className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDate(item.createdAt)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">
                            {item.action.replace(/_/g, ' ')}
                            {item.targetModel && ` · ${item.targetModel}`}
                          </div>
                          {item.actor && (
                            <div className="text-xs text-muted-foreground">{adminText("by") + " "}{item.actor.name} ({item.actor.role})
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{adminText("No recent activity")}</p>
                )}
              </div>
            )}
          </DashboardSection>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Section card wrapper
// ---------------------------------------------------------------------------

interface DashboardSectionProps {
  title: string
  description: string
  icon: React.ElementType
  available: boolean
  loading?: boolean
  children?: React.ReactNode
}

function DashboardSection({
  title,
  description,
  icon: Icon,
  available,
  loading,
  children,
}: DashboardSectionProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">{adminText("Loading…")}</p>
        ) : !available ? (
          <p className="text-sm text-muted-foreground">{adminText("Unable to load data")}</p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Quick stat card
// ---------------------------------------------------------------------------

interface QuickStatCardProps {
  icon: React.ElementType
  title: string
  value: number | string
  subtitle: string
  clickable?: boolean
  href?: string
}

const QuickStatCard = React.memo(function QuickStatCard({
  icon: Icon,
  title,
  value,
  subtitle,
  clickable = false,
  href,
}: QuickStatCardProps) {
  const content = (
    <Card
      className={cn(
        'h-full',
        clickable && 'cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md',
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">
          {typeof value === 'number' ? formatNumber(value) : value}
        </div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  )

  if (clickable && href) {
    return (
      <Link to={href} viewTransition className="block h-full">
        {content}
      </Link>
    )
  }

  return content
})
