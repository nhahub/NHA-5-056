/**
 * src/features/services/pages/ServiceApplicationReviewPage.tsx
 * ------------------------------------------------------------------
 * Dedicated full-page review workspace for a V3 Service Application
 * (`/services/applications/:applicationId`).
 */

import { AlertTriangle, ArrowLeft, FileQuestion, Loader2, RefreshCw } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { useAccess } from '@/hooks/useAccess';
import { queryErrorMessage, queryErrorStatus } from '@/lib/queryError';
import { ROUTES } from '@/routes/paths';
import { PracticalAssessmentSection } from '../components/PracticalAssessmentSection';
import { ServiceApplicationDetail } from '../components/ServiceApplicationDetail';
import { useServiceApplicationDetail } from '../hooks/useServices';
import { useAdminLocale } from '../i18n';

export function ServiceApplicationReviewPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const { hasPermission } = useAccess();
  const { t } = useAdminLocale();
  const canReview = hasPermission('service_applications');
  const canPractical = hasPermission('practical_exams');
  const canView = canReview || canPractical;
  const location = useLocation();
  const isValidId = Boolean(applicationId && /^[a-f\d]{24}$/i.test(applicationId));

  const { detail, isLoading, isError, error, refetch } = useServiceApplicationDetail(
    canView && isValidId ? applicationId ?? null : null,
  );
  const isNotFound = !detail && (!isValidId || queryErrorStatus(error) === 404);

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <h2 className="mb-2 text-xl font-semibold">{t('Access Restricted', 'صلاحية غير متوفرة')}</h2>
        <p className="text-muted-foreground">
          {t("You don't have permission to review service applications.", 'ليست لديك صلاحية مراجعة طلبات الخدمات.')}
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="rounded-2xl border bg-card p-4 sm:p-6">
        <Button variant="ghost" size="sm" className="-ms-2 mb-1" asChild>
          <Link to={canReview ? `${ROUTES.serviceApplications}${location.search}` : ROUTES.practicalAssessments}>
            <ArrowLeft className="me-1.5 h-4 w-4 rtl:rotate-180" />
            {t('Back to Service Applications', 'العودة إلى طلبات الخدمات')}
          </Link>
        </Button>
        <PageHeader
          title={t('Service Application Review', 'مراجعة طلب اعتماد خدمة')}
          description={t(
            'Inspect provider eligibility, verify service documents, manage practical/online assessments, and approve or reject service access.',
            'فحص مؤهلات مقدم الخدمة واعتماد المستندات وإدارة التقييم العملي أو الاختبار الإلكتروني ثم اتخاذ القرار النهائي.',
          )}
        />
      </div>

      {isLoading && !detail ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t('Loading application...', 'جاري تحميل الطلب...')}
        </div>
      ) : isNotFound ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
          <FileQuestion className="h-10 w-10 text-muted-foreground" />
          <h2 className="text-lg font-semibold">{t('Application not found', 'الطلب غير موجود')}</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            {t(
              'This service application does not exist, is still a draft, or the link is invalid.',
              'طلب الخدمة غير موجود أو لا يزال مسودة أو الرابط غير صحيح.',
            )}
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link to={canReview ? ROUTES.serviceApplications : ROUTES.practicalAssessments}>{t('Back to Applications', 'العودة للطلبات')}</Link>
          </Button>
        </div>
      ) : isError || !detail ? (
        <div className="space-y-4 rounded-md border border-destructive/40 bg-destructive/10 p-6 text-sm text-destructive">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{queryErrorMessage(error, t('Failed to load application details', 'فشل تحميل تفاصيل الطلب'))}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="me-1.5 h-4 w-4" />
            {t('Retry', 'إعادة المحاولة')}
          </Button>
        </div>
      ) : (
        canReview ? <ServiceApplicationDetail detail={detail} /> : <div className="space-y-4"><div className="rounded-xl border p-4"><p className="font-semibold">{detail.provider?.fullName}</p><p className="text-sm text-muted-foreground">{detail.service?.nameEn || detail.service?.nameAr}</p></div><PracticalAssessmentSection detail={detail} /></div>
      )}
    </div>
  );
}
