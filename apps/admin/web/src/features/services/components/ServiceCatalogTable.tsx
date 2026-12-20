/**
 * src/features/services/components/ServiceCatalogTable.tsx
 * ------------------------------------------------------------------
 * Service Catalog data table (v3): lifecycle status, provider types,
 * assessment method and effective price, with create/edit/publish/
 * activate/deactivate/archive actions.
 */

'use client';
import { IdentityAvatar } from '@/components/shared/IdentityAvatar';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState, useCallback } from 'react';
import { Plus, Search, Filter, MoreHorizontal, Edit, Eye, CheckCircle, XCircle, Send, Archive, RotateCcw, ClipboardList, Folder, Briefcase } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import {
  getCatalogStatusBadgeClass,
  getCatalogStatusLabel,
  useServiceCategories,
  type ServiceCatalogItem,
} from '../hooks/useServices';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { getCatalogStatusIcon } from './serviceStatusIcons';
import { useProfessions } from '@/features/professions/hooks/useProfessions';
import type { CatalogAssessmentFilter, ServiceCatalogListParams, ServiceCatalogStatus, ServiceActionResult } from '../types';

interface ServiceCatalogTableProps {
  items: ServiceCatalogItem[];
  currentPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onFilterChange: (filters: ServiceCatalogListParams) => void;
  initialFilters: {
    status?: ServiceCatalogStatus | 'all';
    assessmentType?: CatalogAssessmentFilter;
    categoryId?: string;
    professionId?: string;
    q?: string;
    page?: number;
  };
  isLoading: boolean;
  onRowClick?: (item: ServiceCatalogItem) => void;
  onCreate?: () => void;
  onEdit?: (item: ServiceCatalogItem) => void;
  onPublish?: (id: string) => Promise<ServiceActionResult>;
  onActivate?: (id: string) => Promise<ServiceActionResult>;
  onDeactivate?: (id: string) => Promise<ServiceActionResult>;
  onArchive?: (id: string) => Promise<ServiceActionResult>;
}

const ASSESSMENT_LABEL: Record<CatalogAssessmentFilter, string> = {
  practical: 'Practical',
  online: 'Online',
  none: 'None',
};

export function ServiceCatalogTable({
  items,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  initialFilters,
  isLoading,
  onRowClick,
  onCreate,
  onEdit,
  onPublish,
  onActivate,
  onDeactivate,
  onArchive,
}: ServiceCatalogTableProps) {
  const { text: adminText } = useAdminTextLocale()

  const [searchQuery, setSearchQuery] = useState(initialFilters.q || '');
  const [statusFilter, setStatusFilter] = useState<ServiceCatalogStatus | 'all'>(initialFilters.status || 'all');
  const [assessmentFilter, setAssessmentFilter] = useState<CatalogAssessmentFilter | 'all'>(
    initialFilters.assessmentType || 'all',
  );
  const [categoryFilter, setCategoryFilter] = useState(initialFilters.categoryId || 'all');
  const [professionFilter, setProfessionFilter] = useState(initialFilters.professionId || 'all');

  const { professions } = useProfessions();
  const { categories } = useServiceCategories();

  const handleFilterChange = useCallback(() => {
    onFilterChange({
      status: statusFilter !== 'all' ? statusFilter : undefined,
      assessmentType: assessmentFilter !== 'all' ? assessmentFilter : undefined,
      categoryId: categoryFilter && categoryFilter !== 'all' ? categoryFilter : undefined,
      professionId: professionFilter && professionFilter !== 'all' ? professionFilter : undefined,
      q: searchQuery || undefined,
      page: 1,
    });
  }, [onFilterChange, statusFilter, assessmentFilter, categoryFilter, professionFilter, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleFilterChange();
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
    statusFilter !== 'all' ||
    assessmentFilter !== 'all' ||
    categoryFilter !== 'all' ||
    professionFilter !== 'all',
  );
  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setAssessmentFilter('all');
    setCategoryFilter('all');
    setProfessionFilter('all');
    onFilterChange({ page: 1 });
  };

  const totalPages = Math.ceil(total / 20);

  const runAction = (
    action: ((id: string) => Promise<ServiceActionResult>) | undefined,
    id: string,
    successMessage: string,
    failureMessage: string,
  ) => {
    if (!action) return;
    action(id).then((result) => {
      if (result.success) toast.success(successMessage);
      else toast.error(result.error ?? failureMessage);
    });
  };

  const assessmentOf = (item: ServiceCatalogItem): CatalogAssessmentFilter =>
    item.assessment?.required ? (item.assessment.defaultType ?? 'practical') : 'none';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xl">{adminText("Service Catalog")}</CardTitle>
        {onCreate && (
          <Button onClick={onCreate}>
            <Plus className="me-2 h-4 w-4" />{adminText("Add Service")}</Button>
        )}
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <form onSubmit={handleSearchSubmit} className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-[2_1_280px]">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              placeholder={adminText("Search by code or name...")}
              aria-label={adminText("Search by code or name...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 rounded-lg ps-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as ServiceCatalogStatus | 'all')}>
            <SelectTrigger aria-label={adminText("Status")} className="h-10 w-full min-w-[145px] max-w-[190px] flex-1 rounded-lg">
              <ClipboardList className="me-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <SelectValue placeholder={adminText("Status")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All statuses")}</SelectItem>
              <SelectItem value="draft">{adminText("Draft")}</SelectItem>
              <SelectItem value="published">{adminText("Published")}</SelectItem>
              <SelectItem value="archived">{adminText("Archived")}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={assessmentFilter}
            onValueChange={(value) => setAssessmentFilter(value as CatalogAssessmentFilter | 'all')}
          >
            <SelectTrigger aria-label={adminText("Assessment")} className="h-10 w-full min-w-[145px] max-w-[190px] flex-1 rounded-lg">
              <CheckCircle className="me-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <SelectValue placeholder={adminText("Assessment")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All assessments")}</SelectItem>
              <SelectItem value="practical">{adminText("Practical exam")}</SelectItem>
              <SelectItem value="online">{adminText("Online exam")}</SelectItem>
              <SelectItem value="none">{adminText("No assessment")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger aria-label={adminText("Category")} className="h-10 w-full min-w-[145px] max-w-[190px] flex-1 rounded-lg">
              <Folder className="me-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <SelectValue placeholder={adminText("Category")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All categories")}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nameEn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={professionFilter} onValueChange={setProfessionFilter}>
            <SelectTrigger aria-label={adminText("Provider type")} className="h-10 w-full min-w-[145px] max-w-[210px] flex-1 rounded-lg">
              <Briefcase className="me-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <SelectValue placeholder={adminText("Provider type")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All provider types")}</SelectItem>
              {professions.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nameEn} ({p.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ms-auto flex items-center gap-1.5">
            <Button type="submit" className="h-10 rounded-lg px-4">
              <Filter className="me-2 h-4 w-4" aria-hidden="true" />{adminText("Apply")}
            </Button>
            {hasActiveFilters ? (
              <Button type="button" variant="ghost" className="h-10 rounded-lg px-3" onClick={resetFilters}>
                <RotateCcw className="me-1.5 h-4 w-4" aria-hidden="true" />{adminText("Clear filters")}
              </Button>
            ) : null}
          </div>
        </form>

        {/* Table */}
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{adminText("Code")}</TableHead>
                <TableHead>{adminText("Name (EN)")}</TableHead>
                <TableHead>{adminText("Category")}</TableHead>
                <TableHead>{adminText("Provider Types")}</TableHead>
                <TableHead>{adminText("Assessment")}</TableHead>
                <TableHead>{adminText("Min Price")}</TableHead>
                <TableHead>{adminText("Status")}</TableHead>
                <TableHead className="text-right">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{adminText("No services found")}</TableCell>
                </TableRow>
              ) : (
                items.map(item => (
                  <TableRow key={item.id} onClick={() => onRowClick?.(item)} className="cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-mono font-medium">{item.code}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2"><IdentityAvatar name={item.nameEn} photoUrl={item.imageUrl} className="h-10 w-10 rounded-lg"/><div><div className="font-medium text-foreground">{item.nameEn}</div><div className="text-xs text-muted-foreground" dir="rtl">{item.nameAr}</div></div></div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.category ? item.category.nameEn : <span className="text-xs">—</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {item.professions.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          item.professions.map((p) => (
                            <Badge key={p.id} variant="outline" className="text-xs">{p.code}</Badge>
                          ))
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={assessmentOf(item) === 'none' ? 'outline' : 'default'}>
                        {ASSESSMENT_LABEL[assessmentOf(item)]}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {item.minPrice > 0 ? adminText("{p0} EGP", {p0: String(item.minPrice.toLocaleString())}) : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <ServiceStatusBadge
                        label={getCatalogStatusLabel(item.status)}
                        className={getCatalogStatusBadgeClass(item.status)}
                        icon={getCatalogStatusIcon(item.status)}
                        hint={item.isActive ? adminText("Enabled for providers") : adminText("Disabled for providers")}
                      />
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={adminText("Actions for {p0}", {p0: String(item.nameEn)})}
                          >
                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {onRowClick && (
                            <DropdownMenuItem onClick={() => onRowClick(item)}>
                              <Eye className="mr-2 h-4 w-4" />{adminText("View")}</DropdownMenuItem>
                          )}
                          {onEdit && (
                            <DropdownMenuItem onClick={() => onEdit(item)}>
                              <Edit className="mr-2 h-4 w-4" />{adminText("Edit")}</DropdownMenuItem>
                          )}
                          {item.status === 'draft' && onPublish && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  runAction(onPublish, item.id, 'Service published', 'Failed to publish service')
                                }
                              >
                                <Send className="mr-2 h-4 w-4" />{adminText("Publish")}</DropdownMenuItem>
                            </>
                          )}
                          {item.status === 'published' && onActivate && !item.isActive && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-green-600"
                                onClick={() =>
                                  runAction(onActivate, item.id, 'Service activated', 'Failed to activate service')
                                }
                              >
                                <CheckCircle className="mr-2 h-4 w-4" />{adminText("Activate")}</DropdownMenuItem>
                            </>
                          )}
                          {item.status === 'published' && onDeactivate && item.isActive && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() =>
                                  runAction(onDeactivate, item.id, 'Service deactivated', 'Failed to deactivate service')
                                }
                              >
                                <XCircle className="mr-2 h-4 w-4" />{adminText("Deactivate")}</DropdownMenuItem>
                            </>
                          )}
                          {item.status !== 'archived' && onArchive && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-red-600"
                                onClick={() =>
                                  runAction(onArchive, item.id, 'Service archived', 'Failed to archive service')
                                }
                              >
                                <Archive className="mr-2 h-4 w-4" />{adminText("Archive")}</DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted-foreground">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages} — {total} {adminText("services")}
            </span>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={onPageChange}
              showFirstLast
              showPrevNext
              ariaLabel="Catalog pagination"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
