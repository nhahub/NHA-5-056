
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/providers/pages/ProviderApplicationReviewPage.tsx
 * ------------------------------------------------------------------
 * Dedicated, full-page review surface for a single provider application
 * (`/providers/:applicationId`).
 *
 * The applications table stays a compact, scannable queue; every credential,
 * document, interview and practical exam — plus the approval workflow — lives
 * here in a roomy page instead of a cramped modal. All actions, permission
 * checks and API calls are reused from `ProviderApplicationDetail`, so nothing
 * was removed from the provider review flow.
 */

import { AlertTriangle, ArrowLeft, FileQuestion, Loader2, RefreshCw } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'

import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAccess } from '@/hooks/useAccess'
import { queryErrorMessage, queryErrorStatus } from '@/lib/queryError'
import { ROUTES } from '@/routes/paths'

import { ProviderApplicationDetail } from '../components/ProviderApplicationDetail'
import { useProviderApplication } from '../hooks/useProviders'

export function ProviderApplicationReviewPage() {
  const { text: adminText } = useAdminTextLocale()

  const { applicationId } = useParams<{ applicationId: string }>()
  const { hasPermission } = useAccess()
  const canView = hasPermission('provider_applications')
  const location = useLocation()
  const isValidId = Boolean(applicationId && /^[a-f\d]{24}$/i.test(applicationId))

  const { data, isLoading, isError, error, refetch } = useProviderApplication(
    applicationId,
    isValidId,
  )
  const isNotFound = !data && (!isValidId || queryErrorStatus(error) === 404)

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Restricted")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to review provider applications.")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="-ms-2 mb-1" asChild>
          <Link to={`${ROUTES.providers}${location.search}`}>
            <ArrowLeft className="me-1.5 h-4 w-4" />{adminText("Back to Providers")}</Link>
        </Button>
        <PageHeader
          title={adminText("Provider Application Review")}
          description={adminText("Inspect credentials and documents, conduct verification interviews, then approve or reject the applicant.")}
        />
      </div>

      {isLoading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />{adminText("Loading application...")}</div>
      ) : isNotFound ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <FileQuestion className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
          <h2 className="text-lg font-semibold">{adminText("Application not found")}</h2>
          <p className="max-w-md text-sm text-muted-foreground">{adminText("This application does not exist, is not submitted, or the link is invalid.")}</p>
          <Button variant="outline" size="sm" asChild>
            <Link to={`${ROUTES.providers}${location.search}`}>{adminText("Back to Providers")}</Link>
          </Button>
        </div>
      ) : isError || !data ? (
        <div className="space-y-4 rounded-md border border-destructive/40 bg-destructive/10 p-6 text-sm text-destructive">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{queryErrorMessage(error, 'Failed to load this provider application')}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="me-1.5 h-4 w-4" />{adminText("Retry")}</Button>
        </div>
      ) : (
        <ProviderApplicationDetail application={data.application} />
      )}
    </div>
  )
}
