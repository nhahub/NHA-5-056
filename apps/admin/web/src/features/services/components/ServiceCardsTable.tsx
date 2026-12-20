/**
 * src/features/services/components/ServiceCardsTable.tsx
 * ------------------------------------------------------------------
 * Service Cards table (read-only monitor for published provider services).
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState, useCallback } from 'react';
import { Search, Filter, Eye, MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getCardStatusBadgeClass, type ServiceCard } from '../hooks/useServices';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { getCardStatusIcon } from './serviceStatusIcons';
import type { ServiceCardListParams } from '../types';

interface ServiceCardsTableProps {
  cards: ServiceCard[];
  currentPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onFilterChange: (filters: ServiceCardListParams) => void;
  initialFilters: ServiceCardListParams;
  isLoading: boolean;
  onRowClick?: (card: ServiceCard) => void;
}

export function ServiceCardsTable({
  cards,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  initialFilters,
  isLoading,
  onRowClick,
}: ServiceCardsTableProps) {
  const { text: adminText } = useAdminTextLocale()

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<NonNullable<ServiceCardListParams['status']>>(initialFilters.status || 'all');
  const [catalogFilter, setCatalogFilter] = useState(initialFilters.catalogId || '');
  const [providerFilter, setProviderFilter] = useState(initialFilters.providerId || '');
  const [selectedCard, setSelectedCard] = useState<ServiceCard | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const handleFilterChange = useCallback(() => {
    onFilterChange({
      status: statusFilter !== 'all' ? statusFilter : undefined,
      catalogId: catalogFilter && catalogFilter !== 'all' ? catalogFilter : undefined,
      providerId: providerFilter && providerFilter !== 'all' ? providerFilter : undefined,
      page: 1,
    });
  }, [onFilterChange, statusFilter, catalogFilter, providerFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleFilterChange();
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{adminText("Service Cards (Read-Only Monitor)")}</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <form onSubmit={handleSearchSubmit} className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-[2_1_280px]">
            <Search aria-hidden="true" className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={adminText("Search by title...")}
              aria-label={adminText("Search by title...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 rounded-lg ps-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as NonNullable<ServiceCardListParams['status']>)}>
            <SelectTrigger className="h-10 w-full min-w-[145px] max-w-[190px] flex-1 rounded-lg">
              <Filter className="me-2 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <SelectValue placeholder={adminText("Status")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All")}</SelectItem>
              <SelectItem value="published">{adminText("Published")}</SelectItem>
              <SelectItem value="draft">{adminText("Draft")}</SelectItem>
              <SelectItem value="unpublished">{adminText("Unpublished")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={catalogFilter} onValueChange={setCatalogFilter}>
            <SelectTrigger className="h-10 w-full min-w-[145px] max-w-[200px] flex-1 rounded-lg">
              <SelectValue placeholder={adminText("Catalog")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All Catalogs")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={providerFilter} onValueChange={setProviderFilter}>
            <SelectTrigger className="h-10 w-full min-w-[145px] max-w-[200px] flex-1 rounded-lg">
              <SelectValue placeholder={adminText("Provider")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{adminText("All Providers")}</SelectItem>
            </SelectContent>
          </Select>
          <Button type="submit" className="h-10 rounded-lg px-4">
            <Filter className="me-2 h-4 w-4" aria-hidden="true" />{adminText("Apply")}
          </Button>
        </form>

        {/* Table */}
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{adminText("Title (EN)")}</TableHead>
                <TableHead>{adminText("Title (AR)")}</TableHead>
                <TableHead>{adminText("Provider")}</TableHead>
                <TableHead>{adminText("Catalog")}</TableHead>
                <TableHead>{adminText("Price (EGP)")}</TableHead>
                <TableHead>{adminText("Duration")}</TableHead>
                <TableHead>{adminText("Status")}</TableHead>
                <TableHead>{adminText("Published At")}</TableHead>
                <TableHead className="text-right">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : cards.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">{adminText("No service cards found")}</TableCell>
                </TableRow>
              ) : (
                cards.map(card => (
                  <TableRow key={card.id} onClick={() => onRowClick?.(card)} className="cursor-pointer hover:bg-muted/50">
                    <TableCell className="font-medium text-foreground">{card.titleEn}</TableCell>
                    <TableCell className="text-muted-foreground">{card.titleAr}</TableCell>
                    <TableCell>
                      {card.provider ? (
                        <span>{card.provider.fullName}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {card.catalog ? (
                        <span className="font-mono">{card.catalog.code}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {card.price ? (
                        <span className="font-mono">{card.price.toLocaleString()}{" " + adminText("EGP")}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {card.durationMinutes ? (
                        <span>{card.durationMinutes}{" " + adminText("min")}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ServiceStatusBadge
                        label={card.status.charAt(0).toUpperCase() + card.status.slice(1)}
                        className={getCardStatusBadgeClass(card.status)}
                        icon={getCardStatusIcon(card.status)}
                      />
                    </TableCell>
                    <TableCell>
                      {card.publishedAt ? (
                        <span className="text-muted-foreground">{new Date(card.publishedAt).toLocaleDateString()}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={adminText("Actions for {p0}", {p0: String(card.titleEn)})}
                          >
                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setSelectedCard(card); setDetailOpen(true); }}>
                            <Eye className="mr-2 h-4 w-4" />{adminText("View Details")}</DropdownMenuItem>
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
            <span className="text-sm text-muted-foreground">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages} — {total}{" " + adminText("items")}</span>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={onPageChange}
              showFirstLast
              showPrevNext
              ariaLabel="Cards pagination"
            />
          </div>
        )}
      </CardContent>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{adminText("Service Card Details")}</DialogTitle>
          </DialogHeader>
          {selectedCard && (
            <div className="space-y-4 py-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Title (EN)")}</p>
                  <p className="font-medium">{selectedCard.titleEn}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Title (AR)")}</p>
                  <p className="font-medium">{selectedCard.titleAr}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Provider")}</p>
                  <p>{selectedCard.provider?.fullName || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Catalog")}</p>
                  <p>{selectedCard.catalog?.code || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Price")}</p>
                  <p>{selectedCard.price ? adminText("{p0} EGP", {p0: String(selectedCard.price.toLocaleString())}) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Duration")}</p>
                  <p>{selectedCard.durationMinutes ? adminText("{p0} min", {p0: String(selectedCard.durationMinutes)}) : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Status")}</p>
                  <ServiceStatusBadge
                    label={selectedCard.status.charAt(0).toUpperCase() + selectedCard.status.slice(1)}
                    className={getCardStatusBadgeClass(selectedCard.status)}
                    icon={getCardStatusIcon(selectedCard.status)}
                  />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Published At")}</p>
                  <p>{selectedCard.publishedAt ? new Date(selectedCard.publishedAt).toLocaleString() : '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{adminText("Created At")}</p>
                  <p>{new Date(selectedCard.createdAt).toLocaleString()}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}