/**
 * src/features/professions/components/DocumentRequirementsEditor.tsx
 * ------------------------------------------------------------------
 * Edits the documents a provider type uploads in the provider app: names in both languages, required or optional,
 * expiry date, accepted files, size and order. Saving changes the provider app's list right away, and the admin
 * reviews uploads under the same names. Keys of existing documents never change (uploaded files point at them).
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { queryErrorMessage } from '@/lib/queryError';
import { useUpdateProfessionDocumentsMutation } from '../api';
import type { DocumentFileFormat, DocumentRequirement, Profession } from '../types';

const MAX_DOCUMENTS = 20;
const KEY_PATTERN = /^[a-z0-9][a-z0-9_]{1,59}$/;
// JPG covers both spellings of the same format
const FORMAT_CHOICES: { label: string; formats: DocumentFileFormat[] }[] = [
  { label: 'PDF', formats: ['pdf'] },
  { label: 'JPG', formats: ['jpg', 'jpeg'] },
  { label: 'PNG', formats: ['png'] },
  { label: 'WEBP', formats: ['webp'] },
];

interface Row extends DocumentRequirement {
  /** Rows added in this session get their key from the English name when saved. */
  isNew: boolean;
  rowId: string;
}

const toRows = (list: DocumentRequirement[] = []): Row[] =>
  [...list]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((item, index) => ({
      ...item,
      required: item.required !== false,
      expiryRequired: item.expiryRequired === true,
      acceptedFormats: item.acceptedFormats?.length ? item.acceptedFormats : ['pdf', 'jpg', 'jpeg', 'png'],
      maxSizeMb: item.maxSizeMb || 5,
      isNew: false,
      rowId: `${item.key}-${index}`,
    }));

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);

function keysFor(rows: Row[]): string[] {
  const taken = new Set(rows.filter((row) => !row.isNew).map((row) => row.key));
  return rows.map((row, index) => {
    if (!row.isNew) return row.key;
    const base = slug(row.nameEn) || `document_${index + 1}`;
    const start = KEY_PATTERN.test(base) ? base : `document_${base}`.slice(0, 50);
    let key = start;
    for (let n = 2; taken.has(key); n += 1) key = `${start}_${n}`;
    taken.add(key);
    return key;
  });
}

interface DocumentRequirementsEditorProps {
  profession: Profession;
  onClose: () => void;
}

export function DocumentRequirementsEditor({ profession, onClose }: DocumentRequirementsEditorProps) {
  const { t, locale } = useAdminTextLocale();
  const [rows, setRows] = useState<Row[]>(() => toRows(profession.documentRequirements));
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [save, { isLoading }] = useUpdateProfessionDocumentsMutation();
  const typeName = locale === 'ar' ? profession.nameAr : profession.nameEn;

  const patch = (rowId: string, change: Partial<Row>) =>
    setRows((list) => list.map((row) => (row.rowId === rowId ? { ...row, ...change } : row)));
  const move = (index: number, by: number) =>
    setRows((list) => {
      const next = [...list];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });
  const add = () =>
    setRows((list) => [
      ...list,
      {
        key: '',
        nameAr: '',
        nameEn: '',
        required: true,
        expiryRequired: false,
        acceptedFormats: ['pdf', 'jpg', 'jpeg', 'png'],
        maxSizeMb: 5,
        isNew: true,
        rowId: `new-${Date.now()}`,
      },
    ]);

  const nameProblem = (value: string) => value.trim().length < 2 || value.trim().length > 100;
  const invalid = rows.some((row) => nameProblem(row.nameAr) || nameProblem(row.nameEn) || !row.acceptedFormats.length);

  const submit = async () => {
    setShowErrors(true);
    setError(null);
    if (invalid) return;
    if ((profession.status === 'active' || (!profession.status && profession.isActive)) && !rows.some(row => row.required !== false)) {
      setError(t('Active provider types require at least one required document.', 'الأنواع النشطة تحتاج مستندًا مطلوبًا واحدًا على الأقل.'));
      return;
    }
    const keys = keysFor(rows);
    const documentRequirements: DocumentRequirement[] = rows.map((row, index) => ({
      key: keys[index],
      nameAr: row.nameAr.trim(),
      nameEn: row.nameEn.trim(),
      ...(row.description ? { description: row.description } : {}),
      required: row.required,
      expiryRequired: row.expiryRequired,
      acceptedFormats: row.acceptedFormats,
      maxSizeMb: row.maxSizeMb,
      displayOrder: index,
      ...(row.legacyType ? { legacyType: row.legacyType } : {}),
    }));
    try {
      await save({ id: profession.id, documentRequirements }).unwrap();
      toast.success(t('Saved. The provider app shows this list now.', 'تم الحفظ. يعرض تطبيق مقدم الخدمة هذه القائمة الآن.'));
      onClose();
    } catch (saveError) {
      setError(queryErrorMessage(saveError, 'Failed to save the documents'));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !isLoading) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92dvh] overflow-y-auto">
        <DialogHeader className="pe-8 text-start">
          <DialogTitle>{t(`Documents for ${typeName}`, `مستندات ${typeName}`)}</DialogTitle>
          <DialogDescription>
            {t(
              'Providers of this type see these documents in the app, in this order. You review their uploads under the same names.',
              'يرى مقدمو الخدمة من هذا النوع هذه المستندات في التطبيق بهذا الترتيب، وتراجع ما يرفعونه بالأسماء نفسها.',
            )}
          </DialogDescription>
        </DialogHeader>

        {profession.providersCount ? (
          <Alert>
            <AlertDescription>
              {t(
                `${profession.providersCount} providers already use this type. Removing a document does not delete files they uploaded, but those files stop counting.`,
                `يستخدم ${profession.providersCount} من مقدمي الخدمة هذا النوع. عند إزالة مستند لن تُحذف ملفاتهم، لكنها لن تُحتسب.`,
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        <ol className="space-y-3">
          {rows.map((row, index) => {
            const arInvalid = showErrors && nameProblem(row.nameAr);
            const enInvalid = showErrors && nameProblem(row.nameEn);
            const formatsInvalid = showErrors && !row.acceptedFormats.length;
            return (
              <li key={row.rowId} className="space-y-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs tabular-nums">{index + 1}</span>
                    {(locale === 'ar' ? row.nameAr : row.nameEn) || t('New document', 'مستند جديد')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t('Move up', 'نقل لأعلى')}>
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={index === rows.length - 1} onClick={() => move(index, 1)} aria-label={t('Move down', 'نقل لأسفل')}>
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setRows((list) => list.filter((item) => item.rowId !== row.rowId))}
                      aria-label={t('Remove this document', 'إزالة هذا المستند')}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`${row.rowId}-ar`}>{t('Name in Arabic', 'الاسم بالعربية')}</Label>
                    <Input id={`${row.rowId}-ar`} dir="rtl" value={row.nameAr} maxLength={100} aria-invalid={arInvalid} className="aria-invalid:border-destructive" onChange={(event) => patch(row.rowId, { nameAr: event.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`${row.rowId}-en`}>{t('Name in English', 'الاسم بالإنجليزية')}</Label>
                    <Input id={`${row.rowId}-en`} dir="ltr" value={row.nameEn} maxLength={100} aria-invalid={enInvalid} className="aria-invalid:border-destructive" onChange={(event) => patch(row.rowId, { nameEn: event.target.value })} />
                  </div>
                </div>
                {arInvalid || enInvalid ? (
                  <p className="text-xs text-destructive">{t('Both names need 2 to 100 characters.', 'يجب أن يتكون كل اسم من 2 إلى 100 حرف.')}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox checked={row.required} onCheckedChange={(checked) => patch(row.rowId, { required: checked === true })} />
                    {t('Required', 'مطلوب')}
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <Checkbox checked={row.expiryRequired} onCheckedChange={(checked) => patch(row.rowId, { expiryRequired: checked === true })} />
                    {t('Needs an expiry date', 'يتطلب تاريخ انتهاء')}
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="text-muted-foreground">{t('Max size', 'الحد الأقصى للحجم')}</span>
                    <select
                      className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                      value={row.maxSizeMb}
                      onChange={(event) => patch(row.rowId, { maxSizeMb: Number(event.target.value) })}
                    >
                      {[1, 2, 3, 4, 5].map((size) => (
                        <option key={size} value={size}>{t(`${size} MB`, `${size} ميغابايت`)}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">{t('Accepted files', 'أنواع الملفات المقبولة')}</span>
                  {FORMAT_CHOICES.map((choice) => {
                    const on = choice.formats.every((format) => row.acceptedFormats.includes(format));
                    return (
                      <button
                        key={choice.label}
                        type="button"
                        aria-pressed={on}
                        onClick={() =>
                          patch(row.rowId, {
                            acceptedFormats: on
                              ? row.acceptedFormats.filter((format) => !choice.formats.includes(format))
                              : [...new Set([...row.acceptedFormats, ...choice.formats])],
                          })
                        }
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          on ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted',
                        )}
                      >
                        {choice.label}
                      </button>
                    );
                  })}
                  {formatsInvalid ? <span className="text-xs text-destructive">{t('Pick at least one.', 'اختر نوعًا واحدًا على الأقل.')}</span> : null}
                </div>
              </li>
            );
          })}
        </ol>

        <Button type="button" variant="outline" className="gap-2 justify-self-start" onClick={add} disabled={rows.length >= MAX_DOCUMENTS}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {rows.length >= MAX_DOCUMENTS ? t(`Up to ${MAX_DOCUMENTS} documents`, `حتى ${MAX_DOCUMENTS} مستندات`) : t('Add a document', 'إضافة مستند')}
        </Button>

        {error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>
        ) : null}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>{t('Cancel', 'إلغاء')}</Button>
          <Button onClick={() => void submit()} disabled={isLoading || !rows.length}>
            {isLoading ? t('Saving…', 'جارٍ الحفظ…') : t('Save the documents', 'حفظ المستندات')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
