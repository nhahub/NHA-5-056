/**
 * src/features/services/components/ServiceCategoriesPanel.tsx
 * ------------------------------------------------------------------
 * Admin-owned Service Categories (v3). Categories group catalog services in the
 * provider and patient apps; only the Admin defines them.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { Plus, Edit, CheckCircle, XCircle } from 'lucide-react';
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
  const { text: adminText } = useAdminTextLocale()

  const { categories, isLoading, refetch } = useServiceCategories();
  const [createCategory, { isLoading: isCreating }] = useCreateServiceCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateServiceCategoryMutation();
  const [activateCategory] = useActivateServiceCategoryMutation();
  const [deactivateCategory] = useDeactivateServiceCategoryMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceCategory | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_CATEGORY_FORM);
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
        await createCategory({ ...payload, code: form.code.trim().toUpperCase() }).unwrap();
        toast.success(adminText("Category created"));
      }
      setFormOpen(false);
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message || 'Failed to save category';
      setError(message);
    }
  };

  const handleToggleActive = async (category: ServiceCategory) => {
    try {
      if (category.isActive) {
        await deactivateCategory(category.id).unwrap();
        toast.success(adminText("Category deactivated"));
      } else {
        await activateCategory(category.id).unwrap();
        toast.success(adminText("Category activated"));
      }
    } catch (err) {
      const message = (err as { data?: { message?: string } })?.data?.message || 'Failed to update category';
      toast.error(message);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xl">{adminText("Service Categories")}</CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>{adminText("Refresh")}</Button>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />{adminText("Add Category")}</Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{adminText("Code")}</TableHead>
                <TableHead>{adminText("Name (EN)")}</TableHead>
                <TableHead>{adminText("Name (AR)")}</TableHead>
                <TableHead>{adminText("Services")}</TableHead>
                <TableHead>{adminText("Order")}</TableHead>
                <TableHead>{adminText("Status")}</TableHead>
                <TableHead className="text-right">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{adminText("No categories found")}</TableCell>
                </TableRow>
              ) : (
                categories.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="font-mono font-medium">{category.code}</TableCell>
                    <TableCell className="font-medium text-foreground">{category.nameEn}</TableCell>
                    <TableCell className="text-muted-foreground" dir="rtl">{category.nameAr}</TableCell>
                    <TableCell>{category.servicesCount}</TableCell>
                    <TableCell>{category.displayOrder}</TableCell>
                    <TableCell>
                      <Badge variant={category.isActive ? 'default' : 'outline'}>
                        {category.isActive ? adminText("Active") : adminText("Inactive")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={adminText("Edit category")} onClick={() => openEdit(category)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className={category.isActive ? 'h-8 w-8 text-muted-foreground' : 'h-8 w-8 text-green-600'}
                          aria-label={category.isActive ? adminText("Deactivate category") : adminText("Activate category")}
                          onClick={() => handleToggleActive(category)}
                        >
                          {category.isActive ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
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
                  onChange={(e) => patch({ code: e.target.value.toUpperCase() })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryOrder">{adminText("Display Order")}</Label>
                <Input
                  id="categoryOrder"
                  type="number"
                  min="0"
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
                <Input id="categoryIcon" value={form.icon} onChange={(e) => patch({ icon: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoryImage">{adminText("Image URL")}</Label>
                <Input id="categoryImage" value={form.imageUrl} onChange={(e) => patch({ imageUrl: e.target.value })} />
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
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={isCreating || isUpdating}>{adminText("Cancel")}</Button>
              <Button type="submit" disabled={isCreating || isUpdating}>
                {isCreating || isUpdating ? adminText("Saving...") : editing ? adminText("Save Changes") : adminText("Create Category")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
