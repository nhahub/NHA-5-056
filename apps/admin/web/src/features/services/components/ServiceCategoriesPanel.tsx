/**
 * src/features/services/components/ServiceCategoriesPanel.tsx
 * ------------------------------------------------------------------
 * Admin-owned Service Categories (v3). Categories group catalog services in the
 * provider and patient apps; only the Admin defines them.
 */

'use client';
import { IdentityAvatar } from '@/components/shared/IdentityAvatar';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { CatalogImageField } from './CatalogImageField';
import { Plus, Edit, CheckCircle, XCircle, Search } from 'lucide-react';
import { useAccess } from '@/hooks/useAccess';
import { queryErrorMessage } from '@/lib/queryError';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useActivateServiceCategoryMutation,
  useCreateServiceCategoryMutation,
  useDeactivateServiceCategoryMutation,
  useUpdateServiceCategoryMutation,
} from '../api';
import { useServiceCategories } from '../hooks/useServices';
import type { ServiceCategory, ServiceCategoryWriteRequest } from '../types';

interface CategoryFormState extends ServiceCategoryWriteRequest {
  code: string;
}

const EMPTY_CATEGORY_FORM: CategoryFormState = {
  code: '',
  nameEn: '',
  nameAr: '',
  descriptionEn: '',
  descriptionAr: '',
  icon: '',
  imageUrl: '',
  displayOrder: 0,
  isActive: true,
};

function buildCategoryForm(category: ServiceCategory | null): CategoryFormState {
  if (!category) return EMPTY_CATEGORY_FORM;
  return {
    code: category.code,
    nameEn: category.nameEn,
    nameAr: category.nameAr,
    descriptionEn: category.descriptionEn ?? '',
    descriptionAr: category.descriptionAr ?? '',
    icon: category.icon ?? '',
    imageUrl: category.imageUrl ?? '',
    displayOrder: category.displayOrder ?? 0,
    isActive: category.isActive,
  };
}

export function ServiceCategoriesPanel() {
  const { text: adminText, t } = useAdminTextLocale()
  const access = useAccess();
  const canEdit = access.hasPermission('services') && access.hasRole(['owner', 'super-admin']);

  const { categories, isLoading, isError, error: listError, isFetching, refetch } = useServiceCategories();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const visible = categories.filter((c) => (filter === 'all' || c.isActive === (filter === 'active')) && `${c.code} ${c.nameAr} ${c.nameEn}`.toLowerCase().includes(search.trim().toLowerCase()));
  const [createCategory, { isLoading: isCreating }] = useCreateServiceCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateServiceCategoryMutation();
  const [activateCategory] = useActivateServiceCategoryMutation();
  const [deactivateCategory] = useDeactivateServiceCategoryMutation();
  const [toggling, setToggling] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCategory | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_CATEGORY_FORM);
  const [imageBusy,setImageBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_CATEGORY_FORM);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (category: ServiceCategory) => {
    setEditing(category);
    setForm(buildCategoryForm(category));
    setError(null);
    setFormOpen(true);
  };

  const patch = (update: Partial<CategoryFormState>) => setForm((prev) => ({ ...prev, ...update }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || isCreating || isUpdating || imageBusy) return;
    setError(null);
    const payload: ServiceCategoryWriteRequest = {
      nameEn: form.nameEn.trim(),
      nameAr: form.nameAr.trim(),
      descriptionEn: form.descriptionEn?.trim(),
      descriptionAr: form.descriptionAr?.trim(),
      icon: form.icon?.trim(),
      imageUrl: form.imageUrl?.trim(),
      displayOrder: form.displayOrder,
      isActive: form.isActive,
    };
    try {
      if (editing) {
        await updateCategory({ id: editing.id, data: payload }).unwrap();
        toast.success(adminText("Category updated"));
      } else {
        await createCategory({ ...payload, code: form.code.trim().toLowerCase() }).unwrap();
        toast.success(adminText("Category created"));
      }
      setFormOpen(false);
    } catch (err) {
      const message = queryErrorMessage(err, 'Failed to save category');
      setError(message);
    }
  };

  const handleToggleActive = async (category: ServiceCategory) => {
    if (!canEdit || toggling) return;
    setToggling(category.id);
    try {
      if (category.isActive) {
        await deactivateCategory(category.id).unwrap();
        toast.success(adminText("Category deactivated"));
      } else {
        await activateCategory(category.id).unwrap();
        toast.success(adminText("Category activated"));
      }
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to update category'));
    } finally { setToggling(null); }
  };

  return (
    <Card>
      <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 space-y-0 pb-4">
        <CardTitle className="text-xl">{adminText("Service Categories")}</CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>{adminText("Refresh")}</Button>
          {canEdit && <Button onClick={openCreate}>
            <Plus className="me-2 h-4 w-4" />{adminText("Add Category")}</Button>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[[t('Categories', 'التصنيفات'), categories.length], [t('Active', 'نشطة'), categories.filter(c => c.isActive).length], [t('Inactive', 'غير نشطة'), categories.filter(c => !c.isActive).length]].map(([label, count]) => <div key={label} className="rounded-xl border bg-muted/25 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{count}</p></div>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1"><Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true"/><Input className="ps-9" aria-label={t('Search categories', 'بحث التصنيفات')} placeholder={t('Search name or code', 'ابحث بالاسم أو الرمز')} value={search} onChange={e => setSearch(e.target.value)}/></div>
          {['all','active','inactive'].map(value => <Button key={value} size="sm" variant={filter === value ? 'default' : 'outline'} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? t('All', 'الكل') : value === 'active' ? t('Active', 'نشطة') : t('Inactive', 'غير نشطة')}</Button>)}
        </div>
        {isError && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{queryErrorMessage(listError, 'Failed to load categories')}</p>}
        <div className="rounded-lg border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{adminText("Code")}</TableHead>
                <TableHead>{adminText("Name (EN)")}</TableHead>
                <TableHead>{adminText("Name (AR)")}</TableHead>
                <TableHead>{adminText("Services")}</TableHead>
                <TableHead>{adminText("Order")}</TableHead>
                <TableHead>{adminText("Status")}</TableHead>
                <TableHead className="text-end">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : visible.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{adminText("No categories found")}</TableCell>
                </TableRow>
              ) : (
                visible.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="font-mono font-medium">{category.code}</TableCell>
                    <TableCell className="font-medium text-foreground"><div className="flex items-center gap-2"><IdentityAvatar name={category.nameEn} photoUrl={category.imageUrl} className="h-10 w-10 rounded-lg"/>{category.nameEn}</div></TableCell>
                    <TableCell className="text-muted-foreground" dir="rtl">{category.nameAr}</TableCell>
                    <TableCell>{category.servicesCount}</TableCell>
                    <TableCell>{category.displayOrder}</TableCell>
                    <TableCell>
                      <Badge variant={category.isActive ? 'default' : 'outline'}>
                        {category.isActive ? adminText("Active") : adminText("Inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-end">
                      {canEdit ? <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={adminText("Edit category")} onClick={() => openEdit(category)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={category.isActive ? 'h-8 w-8 text-muted-foreground' : 'h-8 w-8 text-green-600'}
                          aria-label={category.isActive ? adminText("Deactivate category") : adminText("Activate category")}
                          disabled={toggling !== null}
                          onClick={() => void handleToggleActive(category)}
                        >
                          {category.isActive ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                        </Button>
                      </div> : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <Dialog open={formOpen && canEdit} onOpenChange={(open) => { if (!isCreating && !isUpdating && !imageBusy) setFormOpen(open); }}>
        <DialogContent className="max-w-2xl max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? adminText("Edit Category") : adminText("Add Category")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="categoryCode">{adminText("Code") + " "}<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="categoryCode"
                  className="font-mono"
                  value={form.code}
                  disabled={Boolean(editing)}
                  dir="ltr"
                  minLength={2}
                  maxLength={40}
                  pattern="[a-z0-9][a-z0-9_\-]{1,39}"
                  onChange={(e) => patch({ code: e.target.value.toLowerCase() })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryOrder">{adminText("Display Order")}</Label>
                <Input
                  id="categoryOrder"
                  type="number"
                  min="0"
                  max="9999"
                  value={form.displayOrder}
                  onChange={(e) => patch({ displayOrder: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryNameEn">{adminText("Name (English)") + " "}<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="categoryNameEn"
                  value={form.nameEn}
                  onChange={(e) => patch({ nameEn: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryNameAr">{adminText("Name (Arabic)") + " "}<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="categoryNameAr"
                  dir="rtl"
                  value={form.nameAr}
                  onChange={(e) => patch({ nameAr: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryIcon">{adminText("Icon")}</Label>
                <Input id="categoryIcon" dir="ltr" value={form.icon} onChange={(e) => patch({ icon: e.target.value.toLowerCase() })} />
              </div>
              <div className="space-y-1.5">
                <CatalogImageField value={form.imageUrl || ''} onChange={imageUrl=>patch({imageUrl})} onBusy={setImageBusy} disabled={isCreating || isUpdating}/>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="categoryDescEn">{adminText("Description (English)")}</Label>
                <Textarea
                  id="categoryDescEn"
                  rows={2}
                  value={form.descriptionEn}
                  onChange={(e) => patch({ descriptionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="categoryDescAr">{adminText("Description (Arabic)")}</Label>
                <Textarea
                  id="categoryDescAr"
                  rows={2}
                  dir="rtl"
                  value={form.descriptionAr}
                  onChange={(e) => patch({ descriptionAr: e.target.value })}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5">
              <Checkbox checked={form.isActive} onCheckedChange={(checked) => patch({ isActive: checked === true })} />
              <span className="text-sm">{adminText("Active")}</span>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={isCreating || isUpdating || imageBusy}>{adminText("Cancel")}</Button>
              <Button type="submit" disabled={isCreating || isUpdating || imageBusy}>
                {isCreating || isUpdating ? adminText("Saving...") : editing ? adminText("Save Changes") : adminText("Create Category")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
