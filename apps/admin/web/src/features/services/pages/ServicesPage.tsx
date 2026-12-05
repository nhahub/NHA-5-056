/**
 * src/features/services/pages/ServicesPage.tsx
 * ------------------------------------------------------------------
 * Main Services page (v3): Service Catalog, Service Categories,
 * Service Applications Review Queue, Online Exams Builder,
 * Exam Attempts & Grading, and historical Service Cards.
 */

'use client';

import { useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Globe } from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ROUTES } from '@/routes/paths';
import { ExamAttemptsPanel } from '../components/ExamAttemptsPanel';
import { OnlineExamsPanel } from '../components/OnlineExamsPanel';
import { ServiceApplicationsTable } from '../components/ServiceApplicationsTable';
import { ServiceCardsTable } from '../components/ServiceCardsTable';
import { ServiceCatalogDetail } from '../components/ServiceCatalogDetail';
import { ServiceCatalogForm } from '../components/ServiceCatalogForm';
import { ServiceCatalogTable } from '../components/ServiceCatalogTable';
import { ServiceCategoriesPanel } from '../components/ServiceCategoriesPanel';
import {
  useCatalogActions,
  useCatalogList,
  useServiceApplicationsList,
  useServiceCardsList,
  type ServiceCatalogItem,
} from '../hooks/useServices';
import { useAdminLocale } from '../i18n';
import type { ServiceCatalogWriteRequest } from '../types';

type TabValue = 'catalog' | 'categories' | 'applications' | 'exams' | 'attempts' | 'previous-attempts' | 'cards';

const VALID_TABS = new Set<TabValue>(['catalog', 'categories', 'applications', 'exams', 'attempts', 'previous-attempts', 'cards']);

interface ServicesPageProps {
  initialTab?: TabValue;
}

export function ServicesPage({ initialTab = 'catalog' }: ServicesPageProps = {}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { locale, toggleLocale, t } = useAdminLocale();

  const rawTab = searchParams.get('tab') as TabValue | null;
  const activeTab: TabValue = rawTab && VALID_TABS.has(rawTab) ? rawTab : initialTab;

  const [selectedCatalogItem, setSelectedCatalogItem] = useState<ServiceCatalogItem | null>(null);
  const [catalogDetailOpen, setCatalogDetailOpen] = useState(false);
  const [catalogFormOpen, setCatalogFormOpen] = useState(false);
  const [editingCatalog, setEditingCatalog] = useState<ServiceCatalogItem | null>(null);
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);

  // Catalog hooks
  const catalogList = useCatalogList();
  const catalogActions = useCatalogActions();

  // Applications hooks (v3)
  const applicationsList = useServiceApplicationsList();

  // Cards hooks
  const cardsList = useServiceCardsList();

  const handleTabChange = useCallback(
    (value: string) => {
      if (value === 'categories') {
        navigate(ROUTES.servicesCategories);
        return;
      }
      if (value === 'applications') {
        navigate(ROUTES.serviceApplications);
        return;
      }
      const next = new URLSearchParams(searchParams);
      if (value === 'catalog') {
        navigate(ROUTES.services);
        return;
      }
      next.set('tab', value);
      navigate({ pathname: ROUTES.services, search: next.toString() ? `?${next.toString()}` : '' }, { replace: true });
    },
    [navigate, searchParams],
  );

  const handleCatalogCreate = useCallback(
    async (payload: ServiceCatalogWriteRequest, code: string) => {
      setIsSavingCatalog(true);
      const result = await catalogActions.createCatalogItem({ ...payload, code: code || undefined });
      setIsSavingCatalog(false);
      if (result.success) {
        toast.success(t('Service created as draft', 'تم إنشاء الخدمة كمسودة'));
        setCatalogFormOpen(false);
      } else {
        toast.error(result.error ?? t('Failed to create service', 'فشل إنشاء الخدمة'));
      }
      return result;
    },
    [catalogActions, t],
  );

  const handleCatalogUpdate = useCallback(
    async (payload: ServiceCatalogWriteRequest) => {
      if (!editingCatalog) return { success: false, error: 'No service to edit' };
      setIsSavingCatalog(true);
      const result = await catalogActions.updateCatalogItem(editingCatalog.id, payload);
      setIsSavingCatalog(false);
      if (result.success) {
        toast.success(t('Service updated', 'تم تحديث الخدمة'));
        setCatalogFormOpen(false);
        setEditingCatalog(null);
      } else {
        toast.error(result.error ?? t('Failed to update service', 'فشل تحديث الخدمة'));
      }
      return result;
    },
    [catalogActions, editingCatalog, t],
  );

  const handleCatalogEdit = useCallback((item: ServiceCatalogItem) => {
    setEditingCatalog(item);
    setCatalogFormOpen(true);
  }, []);

  const handleCatalogRowClick = useCallback((item: ServiceCatalogItem) => {
    setSelectedCatalogItem(item);
    setCatalogDetailOpen(true);
  }, []);

  const handleCloseCatalogDetail = useCallback(() => {
    setCatalogDetailOpen(false);
    setSelectedCatalogItem(null);
  }, []);

  const openCount = applicationsList.summary
    ? applicationsList.summary.submitted +
      applicationsList.summary.under_review +
      applicationsList.summary.requirements_incomplete +
      applicationsList.summary.assessment_pending +
      applicationsList.summary.assessment_scheduled +
      applicationsList.summary.assessment_in_progress +
      applicationsList.summary.passed +
      applicationsList.summary.failed
    : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title={t('Services & Assessments', 'إدارة الخدمات وطلبات الاعتماد والامتحانات')}
          description={t(
            'Manage the official service catalog and categories, review provider applications, run practical & online exams, and grade attempts.',
            'إدارة كتالوج الخدمات والتصنيفات ومراجعة طلبات مقدمي الخدمة وإدارة الامتحانات العملية والإلكترونية وتصحيح المحاولات.',
          )}
        />
        <Button variant="outline" size="sm" onClick={toggleLocale}>
          <Globe className="me-1.5 h-4 w-4" />
          {locale === 'ar' ? 'English (LTR)' : 'العربية (RTL)'}
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-7">
          <TabsTrigger value="catalog">{t('Service Catalog', 'كتالوج الخدمات')}</TabsTrigger>
          <TabsTrigger value="categories">{t('Categories', 'التصنيفات')}</TabsTrigger>
          <TabsTrigger value="applications" className="gap-1.5">
            <span>{t('Service Applications', 'طلبات الخدمات')}</span>
            {openCount > 0 && (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                {openCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="exams">{t('Online Exams', 'الامتحانات الإلكترونية')}</TabsTrigger>
          <TabsTrigger value="attempts">{t('Grade Attempts', 'تصحيح المحاولات')}</TabsTrigger>
          <TabsTrigger value="previous-attempts">{t('Previous Attempts', 'المحاولات السابقة')}</TabsTrigger>
          <TabsTrigger value="cards">{t('Legacy Cards', 'بطاقات سابقة')}</TabsTrigger>
        </TabsList>

        {/* Catalog Tab */}
        <TabsContent value="catalog">
          <ServiceCatalogTable
            items={catalogList.items}
            currentPage={catalogList.currentPage}
            total={catalogList.total}
            onPageChange={catalogList.handlePageChange}
            onFilterChange={catalogList.handleFilterChange}
            initialFilters={catalogList.currentFilters}
            isLoading={catalogList.isLoading}
            onCreate={() => {
              setEditingCatalog(null);
              setCatalogFormOpen(true);
            }}
            onEdit={handleCatalogEdit}
            onPublish={catalogActions.publishCatalogItem}
            onActivate={catalogActions.activateCatalogItem}
            onDeactivate={catalogActions.deactivateCatalogItem}
            onArchive={catalogActions.archiveCatalogItem}
            onRowClick={handleCatalogRowClick}
          />
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories">
          <ServiceCategoriesPanel />
        </TabsContent>

        {/* Service Applications Tab (v3) */}
        <TabsContent value="applications">
          <ServiceApplicationsTable
            applications={applicationsList.applications}
            summary={applicationsList.summary}
            currentPage={applicationsList.currentPage}
            total={applicationsList.total}
            isLoading={applicationsList.isLoading}
            isFetching={applicationsList.isFetching}
            isError={applicationsList.isError}
            error={applicationsList.error}
            initialFilters={applicationsList.currentFilters}
            onFilterChange={applicationsList.handleFilterChange}
            onPageChange={applicationsList.handlePageChange}
            onRefresh={() => applicationsList.refetch()}
            onOpenApplication={(id) => navigate(ROUTES.serviceApplication(id))}
          />
        </TabsContent>

        {/* Online Exams Builder Tab */}
        <TabsContent value="exams">
          <OnlineExamsPanel />
        </TabsContent>

        {/* Grade Attempts Tab */}
        <TabsContent value="attempts">
          <ExamAttemptsPanel mode="grading" />
        </TabsContent>

        {/* Previous Attempts & Retakes Tab */}
        <TabsContent value="previous-attempts">
          <ExamAttemptsPanel mode="previous" />
        </TabsContent>

        {/* Legacy Cards Tab */}
        <TabsContent value="cards">
          <ServiceCardsTable
            cards={cardsList.cards}
            currentPage={cardsList.currentPage}
            total={cardsList.total}
            onPageChange={cardsList.handlePageChange}
            onFilterChange={cardsList.handleFilterChange}
            initialFilters={cardsList.currentFilters}
            isLoading={cardsList.isLoading}
          />
        </TabsContent>
      </Tabs>

      {/* Catalog Detail Dialog */}
      {catalogDetailOpen && selectedCatalogItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border bg-background shadow-lg">
            <ServiceCatalogDetail
              item={selectedCatalogItem}
              onClose={handleCloseCatalogDetail}
              onEdit={handleCatalogEdit}
              onPublish={catalogActions.publishCatalogItem}
              onActivate={catalogActions.activateCatalogItem}
              onDeactivate={catalogActions.deactivateCatalogItem}
              onArchive={catalogActions.archiveCatalogItem}
            />
          </div>
        </div>
      )}

      {/* Catalog Create/Edit Dialog */}
      {catalogFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingCatalog ? t('Edit service', 'تعديل الخدمة') : t('Add service', 'إضافة خدمة')}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
          >
            <ServiceCatalogForm
              key={editingCatalog?.id ?? 'new'}
              initialData={editingCatalog}
              onSubmit={editingCatalog ? (payload) => handleCatalogUpdate(payload) : handleCatalogCreate}
              onClose={() => {
                setCatalogFormOpen(false);
                setEditingCatalog(null);
              }}
              isLoading={isSavingCatalog}
            />
          </div>
        </div>
      )}
    </div>
  );
}
