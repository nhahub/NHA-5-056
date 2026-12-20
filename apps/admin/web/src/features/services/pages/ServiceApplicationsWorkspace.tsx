import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { ROUTES } from '@/routes/paths';
import { useServiceApplicationsList } from '../hooks/useServices';
import { ServiceApplicationsTable } from '../components/ServiceApplicationsTable';
import { useAdminLocale } from '../i18n';
export function ServiceApplicationsWorkspace(){
 const {t}=useAdminLocale(), navigate=useNavigate();const q=useServiceApplicationsList();
 return <div className="space-y-6"><PageHeader title={t('Service applications','طلبات الخدمات')} description={t('Review applications and documents within your assigned permissions.','راجع طلبات الخدمات والمستندات ضمن صلاحياتك المحددة.')}/><ServiceApplicationsTable applications={q.applications} summary={q.summary} currentPage={q.currentPage} total={q.total} isLoading={q.isLoading} isFetching={q.isFetching} isError={q.isError} error={q.error} initialFilters={q.currentFilters} onFilterChange={q.handleFilterChange} onPageChange={q.handlePageChange} onRefresh={()=>q.refetch()} onOpenApplication={id=>navigate(ROUTES.serviceApplication(id))}/></div>;
}
