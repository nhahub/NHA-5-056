/**
 * src/features/services/components/ServiceCatalogForm.tsx
 * ------------------------------------------------------------------
 * Create / edit form for a service catalog item (v3).
 *
 * Sections mirror the backend contract: Basic Information, Provider Types,
 * Requirements (+ documents), Assessment, Pricing & Booking, Coverage and
 * Publication. The form emits a `ServiceCatalogWriteRequest`; `code` is handled
 * separately because it is create-only and immutable afterwards.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  FileText,
  Briefcase,
  ClipboardList,
  ShieldCheck,
  Wallet,
  MapPin,
  Settings2,
  Loader2,
  Check,
  type LucideIcon,
} from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useProfessions } from '@/features/professions/hooks/useProfessions';
import { useServiceCategories, type ServiceCatalogItem } from '../hooks/useServices';
import { CatalogImageField } from './CatalogImageField';
import { normalizeAdditionalRequirements } from './additionalRequirements';
import type {
  AssessmentMethod,
  CatalogVisibility,
  DeliveryType,
  PricingUnit,
  ServiceCatalogAdditionalRequirement,
  ServiceCatalogWriteRequest,
  ServiceDocumentRequirement,
} from '../types';

/** The Egyptian governorates recognized by the backend, with display labels. */
const GOVERNORATES: { value: string; label: string }[] = [
  { value: 'cairo', label: 'Cairo' },
  { value: 'giza', label: 'Giza' },
  { value: 'alexandria', label: 'Alexandria' },
  { value: 'qalyubia', label: 'Qalyubia' },
  { value: 'sharqia', label: 'Sharqia' },
  { value: 'dakahlia', label: 'Dakahlia' },
  { value: 'gharbia', label: 'Gharbia' },
  { value: 'monufia', label: 'Monufia' },
  { value: 'beheira', label: 'Beheira' },
  { value: 'kafr_el_sheikh', label: 'Kafr El Sheikh' },
  { value: 'damietta', label: 'Damietta' },
  { value: 'port_said', label: 'Port Said' },
  { value: 'ismailia', label: 'Ismailia' },
  { value: 'suez', label: 'Suez' },
  { value: 'faiyum', label: 'Faiyum' },
  { value: 'beni_suef', label: 'Beni Suef' },
  { value: 'minya', label: 'Minya' },
  { value: 'asyut', label: 'Asyut' },
  { value: 'sohag', label: 'Sohag' },
  { value: 'qena', label: 'Qena' },
  { value: 'luxor', label: 'Luxor' },
  { value: 'aswan', label: 'Aswan' },
  { value: 'red_sea', label: 'Red Sea' },
  { value: 'new_valley', label: 'New Valley' },
  { value: 'matrouh', label: 'Matrouh' },
  { value: 'north_sinai', label: 'North Sinai' },
  { value: 'south_sinai', label: 'South Sinai' },
];

const PRICING_UNITS: { value: PricingUnit; label: string }[] = [
  { value: 'visit', label: 'Per visit' },
  { value: 'session', label: 'Per session' },
  { value: 'hour', label: 'Per hour' },
];

const DELIVERY_TYPES: { value: DeliveryType; label: string }[] = [
  { value: 'home_visit', label: 'Home visit' },
  { value: 'clinic', label: 'Clinic' },
  { value: 'online', label: 'Online' },
];

interface DocumentRow extends ServiceDocumentRequirement {
  /** Stable React key that is never submitted. */
  rowId: string;
}

interface CatalogFormState {
  code: string;
  nameEn: string;
  nameAr: string;
  categoryId: string;
  imageUrl: string;
  shortDescriptionEn: string;
  shortDescriptionAr: string;
  descriptionEn: string;
  descriptionAr: string;
  displayOrder: number;
  visibility: CatalogVisibility;
  isActive: boolean;
  isFeatured: boolean;
  professionIds: string[];
  experienceYears: number;
  qualifications: string[];
  skills: string[];
  certificates: string[];
  additional: ServiceCatalogAdditionalRequirement[];
  documents: DocumentRow[];
  assessmentRequired: boolean;
  assessmentType: AssessmentMethod;
  onlineExamId: string;
  assessmentSkills: string[];
  criteria: string[];
  practicalChecklist: string[];
  minPrice: number;
  unit: PricingUnit;
  estimatedDurationMinutes: number;
  deliveryType: DeliveryType;
  bookingInstructionsEn: string;
  bookingInstructionsAr: string;
  governorates: string[];
  coverageNotesEn: string;
  coverageNotesAr: string;
}

const EMPTY_FORM: CatalogFormState = {
  code: '',
  nameEn: '',
  nameAr: '',
  categoryId: '',
  imageUrl: '',
  shortDescriptionEn: '',
  shortDescriptionAr: '',
  descriptionEn: '',
  descriptionAr: '',
  displayOrder: 0,
  visibility: 'public',
  isActive: true,
  isFeatured: false,
  professionIds: [],
  experienceYears: 0,
  qualifications: [],
  skills: [],
  certificates: [],
  additional: [],
  documents: [],
  assessmentRequired: false,
  assessmentType: 'practical',
  onlineExamId: '',
  assessmentSkills: [],
  criteria: [],
  practicalChecklist: [],
  minPrice: 0,
  unit: 'visit',
  estimatedDurationMinutes: 0,
  deliveryType: 'home_visit',
  bookingInstructionsEn: '',
  bookingInstructionsAr: '',
  governorates: [],
  coverageNotesEn: '',
  coverageNotesAr: '',
};

let rowSequence = 0;
function createRowId() {
  rowSequence += 1;
  return `row-${rowSequence}`;
}

// ============================================================
// Service code (auto-generated, read-only). The backend is
// authoritative: it re-checks uniqueness and returns the final code.
// ============================================================

/** Lowercases and turns anything that is not a letter or a digit into a hyphen. */
function slugifyCode(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Builds the code preview from the category code and the English name (matches the backend). */
function generateServiceCode(nameEn: string, categoryCode?: string | null): string {
  const parts = [slugifyCode(categoryCode ?? ''), slugifyCode(nameEn)].filter(Boolean);
  let base = parts.join('-').replace(/-+/g, '-').slice(0, 40).replace(/[-_]+$/g, '');
  if (base.length < 3) base = `${base || 'svc'}-service`.replace(/^[-_]+/, '');
  return base.slice(0, 40);
}

// ============================================================
// LocalStorage draft (new services only). Key + version so that a
// future form change can safely ignore an outdated draft.
// ============================================================
const DRAFT_KEY = 'tabibigo_admin_service_form_draft';
const DRAFT_VERSION = 1;
const DRAFT_DEBOUNCE_MS = 600;
interface StoredDraft {
  version: number;
  savedAt: number;
  state: CatalogFormState;
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** The governorate values the backend accepts (used to drop unknown restored values). */
const GOVERNORATE_VALUES = new Set(GOVERNORATES.map((g) => g.value));

/** Rebuilds a safe `CatalogFormState` from unknown LocalStorage data, filling gaps with defaults. */
function sanitizeFormState(raw: unknown): CatalogFormState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const text = (key: string) => (typeof s[key] === 'string' ? (s[key] as string) : '');
  const number = (key: string) => (typeof s[key] === 'number' && Number.isFinite(s[key]) ? (s[key] as number) : 0);
  const flag = (key: string, fallback = false) => (typeof s[key] === 'boolean' ? (s[key] as boolean) : fallback);
  const list = (key: string) => (isStringArray(s[key]) ? (s[key] as string[]) : []);

  const documents: DocumentRow[] = Array.isArray(s.documents)
    ? (s.documents as unknown[]).map((entry) => {
        const d = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
        return {
          rowId: typeof d.rowId === 'string' ? d.rowId : createRowId(),
          key: typeof d.key === 'string' ? d.key : '',
          nameEn: typeof d.nameEn === 'string' ? d.nameEn : '',
          nameAr: typeof d.nameAr === 'string' ? d.nameAr : '',
          description: typeof d.description === 'string' ? d.description : undefined,
          required: typeof d.required === 'boolean' ? d.required : false,
          acceptedFormats: isStringArray(d.acceptedFormats) ? d.acceptedFormats : undefined,
          maxSizeMb: typeof d.maxSizeMb === 'number' && Number.isFinite(d.maxSizeMb) ? d.maxSizeMb : undefined,
          expiryRequired: typeof d.expiryRequired === 'boolean' ? d.expiryRequired : false,
        };
      })
    : [];

  return {
    code: text('code'),
    nameEn: text('nameEn'),
    nameAr: text('nameAr'),
    categoryId: text('categoryId'),
    imageUrl: text('imageUrl'),
    shortDescriptionEn: text('shortDescriptionEn'),
    shortDescriptionAr: text('shortDescriptionAr'),
    descriptionEn: text('descriptionEn'),
    descriptionAr: text('descriptionAr'),
    displayOrder: number('displayOrder'),
    visibility: s.visibility === 'unlisted' ? 'unlisted' : 'public',
    isActive: flag('isActive', true),
    isFeatured: flag('isFeatured'),
    professionIds: list('professionIds'),
    experienceYears: number('experienceYears'),
    qualifications: list('qualifications'),
    skills: list('skills'),
    certificates: list('certificates'),
    additional: normalizeAdditionalRequirements(s.additional),
    documents,
    assessmentRequired: flag('assessmentRequired'),
    assessmentType: 'practical',
    onlineExamId: text('onlineExamId'),
    assessmentSkills: list('assessmentSkills'),
    criteria: list('criteria'),
    practicalChecklist: list('practicalChecklist'),
    minPrice: number('minPrice'),
    unit: s.unit === 'session' || s.unit === 'hour' ? s.unit : 'visit',
    estimatedDurationMinutes: number('estimatedDurationMinutes'),
    deliveryType: s.deliveryType === 'clinic' || s.deliveryType === 'online' ? s.deliveryType : 'home_visit',
    bookingInstructionsEn: text('bookingInstructionsEn'),
    bookingInstructionsAr: text('bookingInstructionsAr'),
    governorates: list('governorates').filter((value) => GOVERNORATE_VALUES.has(value)),
    coverageNotesEn: text('coverageNotesEn'),
    coverageNotesAr: text('coverageNotesAr'),
  };
}

const isEmptyFormState = (state: CatalogFormState): boolean => JSON.stringify(state) === JSON.stringify(EMPTY_FORM);

/** Reads and validates a saved new-service draft; returns null when absent/invalid/outdated. */
function readDraft(): CatalogFormState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (!parsed || parsed.version !== DRAFT_VERSION || !parsed.state) {
      window.localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    const restored = sanitizeFormState(parsed.state);
    return isEmptyFormState(restored) ? null : restored;
  } catch {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage unavailable */
    }
    return null;
  }
}

function writeDraft(state: CatalogFormState) {
  if (typeof window === 'undefined') return;
  try {
    if (isEmptyFormState(state)) {
      window.localStorage.removeItem(DRAFT_KEY);
      return;
    }
    const payload: StoredDraft = { version: DRAFT_VERSION, savedAt: Date.now(), state };
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
  } catch {
    /* quota exceeded or storage unavailable: keep working without the draft */
  }
}

function clearDraft() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Derives a stable document key from the English name. */
function slugifyDocumentKey(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

/** Maps a catalog item (or `null` for a new one) onto the editable form state. */
function buildFormState(initialData: ServiceCatalogItem | null): CatalogFormState {
  if (!initialData) return EMPTY_FORM;
  const detail = initialData.requirementsDetail;
  const assessment = initialData.assessment;
  return {
    code: initialData.code || '',
    nameEn: initialData.nameEn || '',
    nameAr: initialData.nameAr || '',
    categoryId: initialData.categoryId || '',
    imageUrl: initialData.imageUrl || '',
    shortDescriptionEn: initialData.shortDescriptionEn || '',
    shortDescriptionAr: initialData.shortDescriptionAr || '',
    descriptionEn: initialData.descriptionEn || '',
    descriptionAr: initialData.descriptionAr || '',
    displayOrder: initialData.displayOrder ?? 0,
    visibility: initialData.visibility ?? 'public',
    isActive: initialData.isActive ?? true,
    isFeatured: initialData.isFeatured ?? false,
    professionIds: initialData.professionIds ?? initialData.professions?.map((p) => p.id) ?? [],
    experienceYears: detail?.experienceYears ?? 0,
    qualifications: detail?.qualifications ?? [],
    skills: detail?.skills ?? [],
    certificates: detail?.certificates ?? [],
    additional: normalizeAdditionalRequirements(detail?.additional),
    documents: (detail?.documents ?? []).map((doc) => ({ ...doc, rowId: createRowId() })),
    assessmentRequired: assessment?.required ?? false,
    assessmentType: assessment?.defaultType ?? 'practical',
    onlineExamId: assessment?.onlineExamId ?? '',
    assessmentSkills: assessment?.requiredSkills ?? [],
    criteria: assessment?.criteria ?? [],
    practicalChecklist: initialData.practicalChecklist ?? [],
    minPrice: initialData.pricing?.minPrice ?? initialData.priceReference?.min ?? 0,
    unit: initialData.pricing?.unit ?? 'visit',
    estimatedDurationMinutes: initialData.pricing?.estimatedDurationMinutes ?? initialData.durationOptions?.[0] ?? 0,
    deliveryType: initialData.pricing?.deliveryType ?? 'home_visit',
    bookingInstructionsEn: initialData.pricing?.bookingInstructionsEn ?? '',
    bookingInstructionsAr: initialData.pricing?.bookingInstructionsAr ?? '',
    governorates: initialData.coverage?.governorates ?? [],
    coverageNotesEn: initialData.coverage?.notesEn ?? '',
    coverageNotesAr: initialData.coverage?.notesAr ?? '',
  };
}

/** Builds the backend write payload from the form state. */
function buildWriteRequest(state: CatalogFormState): ServiceCatalogWriteRequest {
  const documents: ServiceDocumentRequirement[] = state.documents
    .filter((doc) => doc.nameEn.trim() !== '' || doc.nameAr.trim() !== '')
    .map((doc, index) => ({
      key: doc.key || slugifyDocumentKey(doc.nameEn) || `document_${index + 1}`,
      nameEn: doc.nameEn.trim(),
      nameAr: doc.nameAr.trim(),
      description: doc.description?.trim() || undefined,
      required: doc.required ?? false,
      acceptedFormats: doc.acceptedFormats,
      maxSizeMb: doc.maxSizeMb,
      expiryRequired: doc.expiryRequired ?? false,
      displayOrder: index,
    }));

  const additional: ServiceCatalogAdditionalRequirement[] = state.additional
    .map((item) => ({ nameEn: item.nameEn.trim(), nameAr: item.nameAr.trim() }))
    .filter((item) => item.nameEn !== '' || item.nameAr !== '');

  return {
    nameAr: state.nameAr.trim(),
    nameEn: state.nameEn.trim(),
    categoryId: state.categoryId || null,
    imageUrl: state.imageUrl.trim(),
    shortDescriptionAr: state.shortDescriptionAr.trim(),
    shortDescriptionEn: state.shortDescriptionEn.trim(),
    descriptionAr: state.descriptionAr.trim(),
    descriptionEn: state.descriptionEn.trim(),
    displayOrder: state.displayOrder,
    professionIds: state.professionIds,
    requirementsDetail: {
      experienceYears: state.experienceYears,
      qualifications: state.qualifications,
      skills: state.skills,
      certificates: state.certificates,
      documents,
      additional,
    },
    assessment: {
      required: state.assessmentRequired,
      defaultType: state.assessmentRequired && state.assessmentType === 'practical' ? 'practical' : undefined,
      requiredSkills: state.assessmentSkills,
      criteria: state.criteria,
    },
    practicalChecklist: state.assessmentType === 'online' ? undefined : state.assessmentRequired ? state.practicalChecklist : [],
    pricing: {
      minPrice: state.minPrice,
      currency: 'EGP',
      unit: state.unit,
      estimatedDurationMinutes: state.estimatedDurationMinutes || null,
      deliveryType: state.deliveryType,
      bookingInstructionsAr: state.bookingInstructionsAr.trim(),
      bookingInstructionsEn: state.bookingInstructionsEn.trim(),
    },
    coverage: {
      governorates: state.governorates,
      notesAr: state.coverageNotesAr.trim(),
      notesEn: state.coverageNotesEn.trim(),
    },
    isActive: state.isActive,
    isFeatured: state.isFeatured,
    visibility: state.visibility,
  };
}

/** Visually separates a group of related fields into a consistent card. */
function FormSection({
  icon: Icon,
  title,
  description,
  action,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('rounded-xl border border-border bg-secondary/40 p-4 sm:p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Small editor for a list of plain strings (add / edit / remove). */
function StringListEditor({
  values,
  onChange,
  placeholder,
  addLabel = 'Add item',
  ordered = false,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  addLabel?: string;
  ordered?: boolean;
}) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <div className="space-y-2">
      {values.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card/60 px-4 py-4 text-center">
          <p className="text-xs text-muted-foreground">{adminText("No items yet")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {values.map((value, index) => (
            <li key={index} className="flex items-center gap-2">
              {ordered ? (
                <span className="w-5 shrink-0 text-center text-xs text-muted-foreground">{index + 1}</span>
              ) : null}
              <Input
                type="text"
                value={value}
                placeholder={placeholder}
                aria-label={placeholder}
                onChange={(e) => onChange(values.map((v, i) => (i === index ? e.target.value : v)))}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={adminText("Remove item")}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => onChange(values.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...values, ''])}>
        <Plus className="h-4 w-4" />
        {addLabel}
      </Button>
    </div>
  );
}

/** Editor for a list of bilingual items (English + Arabic): add / edit / remove per entry. */
function BilingualListEditor({
  values,
  onChange,
  placeholderEn,
  placeholderAr,
  addLabel = 'Add requirement',
}: {
  values: ServiceCatalogAdditionalRequirement[];
  onChange: (next: ServiceCatalogAdditionalRequirement[]) => void;
  placeholderEn: string;
  placeholderAr: string;
  addLabel?: string;
}) {
  const { text: adminText } = useAdminTextLocale()

  const update = (index: number, patch: Partial<ServiceCatalogAdditionalRequirement>) =>
    onChange(values.map((value, i) => (i === index ? { ...value, ...patch } : value)));

  return (
    <div className="space-y-2">
      {values.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card/60 px-4 py-4 text-center">
          <p className="text-xs text-muted-foreground">{adminText("No items yet")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {values.map((value, index) => (
            <li key={index} className="flex items-start gap-2">
              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <Input
                  type="text"
                  value={value.nameEn}
                  placeholder={placeholderEn}
                  aria-label={adminText("Requirement (English) {p0}", {p0: String(index + 1)})}
                  onChange={(e) => update(index, { nameEn: e.target.value })}
                />
                <Input
                  type="text"
                  dir="rtl"
                  lang="ar"
                  value={value.nameAr}
                  placeholder={placeholderAr}
                  aria-label={adminText("Requirement (Arabic) {p0}", {p0: String(index + 1)})}
                  onChange={(e) => update(index, { nameAr: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={adminText("Remove requirement")}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => onChange(values.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...values, { nameEn: '', nameAr: '' }])}>
        <Plus className="h-4 w-4" />
        {addLabel}
      </Button>
    </div>
  );
}

export interface ServiceCatalogFormProps {
  initialData: ServiceCatalogItem | null;
  /** Receives the write payload and the (auto-generated) code; the page sends it to the API. */
  onSubmit: (payload: ServiceCatalogWriteRequest, code: string) => Promise<{ success: boolean; error?: string }>;
  onClose: () => void;
  isLoading: boolean;
}

type SaveState = 'idle' | 'saving' | 'saved';

export function ServiceCatalogForm({ initialData, onSubmit, onClose, isLoading }: ServiceCatalogFormProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const { professions } = useProfessions();
  const { categories } = useServiceCategories();
  const eligibleProfessions = professions.filter((profession) => profession.status !== 'draft');

  const isEditing = Boolean(initialData);
  // A saved draft is only restored for a new service; editing an existing one never touches it.
  const [restoredDraft] = useState<CatalogFormState | null>(() => (initialData ? null : readDraft()));
  const [form, setForm] = useState<CatalogFormState>(() =>
    initialData ? buildFormState(initialData) : restoredDraft ?? EMPTY_FORM,
  );
  const [saveState, setSaveState] = useState<SaveState>(() => (restoredDraft ? 'saved' : 'idle'));
  const [imageBusy,setImageBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  const saveTimer = useRef<number | null>(null);
  const lastPersisted = useRef<string>(JSON.stringify(form));

  // The code is generated from the category and the English name; the backend guarantees uniqueness.
  const generatedCode = useMemo(() => {
    if (isEditing) return form.code;
    const categoryCode = categories.find((category) => category.id === form.categoryId)?.code;
    return generateServiceCode(form.nameEn, categoryCode);
  }, [isEditing, form.code, form.categoryId, form.nameEn, categories]);

  // Active categories are selectable; the service's current category stays available even if it was disabled.
  const selectableCategories = useMemo(
    () => categories.filter((category) => category.isActive || category.id === form.categoryId),
    [categories, form.categoryId],
  );
  const currentCategoryDisabled =
    isEditing && Boolean(form.categoryId) && categories.some((c) => c.id === form.categoryId && !c.isActive);

  // Debounced auto-save of unsent form data (new services only).
  useEffect(() => {
    if (isEditing) return;
    const serialized = JSON.stringify(form);
    if (serialized === lastPersisted.current) return;
    setSaveState('saving');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      writeDraft(form);
      lastPersisted.current = serialized;
      setSaveState('saved');
    }, DRAFT_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [form, isEditing]);

  const patch = (update: Partial<CatalogFormState>) => setForm((prev) => ({ ...prev, ...update }));

  /** Closes the form, asking for confirmation before discarding a saved draft. */
  const requestClose = useCallback(() => {
    if (imageBusy) return;
    if (!isEditing && !isEmptyFormState(form)) {
      setDiscardConfirmOpen(true);
      return;
    }
    onClose();
  }, [isEditing, form, onClose, imageBusy]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [requestClose]);

  const toggleProfession = (id: string, checked: boolean) =>
    patch({
      professionIds: checked ? [...form.professionIds, id] : form.professionIds.filter((p) => p !== id),
    });

  const toggleGovernorate = (value: string, checked: boolean) =>
    patch({
      governorates: checked ? [...form.governorates, value] : form.governorates.filter((g) => g !== value),
    });

  const addDocument = () =>
    patch({ documents: [...form.documents, { rowId: createRowId(), key: '', nameEn: '', nameAr: '', required: true }] });

  const updateDocument = (index: number, row: Partial<DocumentRow>) =>
    patch({ documents: form.documents.map((doc, i) => (i === index ? { ...doc, ...row } : doc)) });

  const removeDocument = (index: number) =>
    patch({ documents: form.documents.filter((_, i) => i !== index) });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || imageBusy) return;
    setSubmitError(null);
    const payload = buildWriteRequest(form);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.value === 'publish') Object.assign(payload, { status: 'published', isActive: true });
    const result = await onSubmit(payload, generatedCode);
    if (!result.success) setSubmitError(result.error ?? t("Could not save service", "تعذر حفظ الخدمة"));
    // Only a successful create clears the draft; a failure keeps it for a retry.
    if (result.success && !isEditing) {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      clearDraft();
    }
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      {/* Fixed header */}
      <header className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {isEditing ? adminText("Edit Service") : adminText("Add Service")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {isEditing
              ? adminText("Update the details, requirements, assessment and pricing for this service.")
              : adminText("Define a new service in the official catalog. It starts as a draft until published.")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!isEditing && saveState !== 'idle' ? (
            <span
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              {saveState === 'saving' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              )}
              {saveState === 'saving' ? adminText("Saving…") : adminText("Saved")}
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={requestClose}
            aria-label={adminText("Close dialog")}
            className="-me-2 shrink-0 text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Scrollable body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Basic Information */}
          <FormSection
            icon={FileText}
            title={adminText("Basic Information")}
            description={adminText("Identifying details shown across the console and apps.")}
            className="lg:col-span-2"
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="code">{adminText("Code")}</Label>
                <Input
                  id="code"
                  type="text"
                  className="font-mono"
                  value={generatedCode}
                  readOnly
                  placeholder={adminText("Generated automatically")}
                  aria-readonly="true"
                />
                <p className="text-xs text-muted-foreground">
                  {isEditing
                    ? adminText("The code cannot be changed.")
                    : adminText("Generated automatically from the category and name; the backend guarantees it is unique.")}
                </p>
              </div>
              <div className="sm:col-span-2"><CatalogImageField value={form.imageUrl} onChange={imageUrl=>patch({imageUrl})} onBusy={setImageBusy} disabled={isLoading}/></div>
              <div className="space-y-1.5">
                <Label htmlFor="nameEn">{adminText("Name (English)") + " "}<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="nameEn"
                  type="text"
                  minLength={3}
                  maxLength={100}
                  value={form.nameEn}
                  onChange={(e) => patch({ nameEn: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nameAr">{adminText("Name (Arabic)") + " "}<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="nameAr"
                  type="text"
                  minLength={3}
                  maxLength={100}
                  dir="rtl"
                  value={form.nameAr}
                  onChange={(e) => patch({ nameAr: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category">{adminText("Category")}</Label>
                <Select
                  value={form.categoryId || 'none'}
                  onValueChange={(value) => patch({ categoryId: value === 'none' ? '' : value })}
                >
                  <SelectTrigger id="category">
                    <SelectValue placeholder={adminText("Select a category")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{adminText("Uncategorized")}</SelectItem>
                    {selectableCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span className="flex items-center gap-2">
                          <span>{c.nameEn}</span>
                          {c.nameAr ? (
                            <span className="text-xs text-muted-foreground" dir="rtl" lang="ar">
                              {c.nameAr}
                            </span>
                          ) : null}
                          {!c.isActive ? <span className="text-xs text-muted-foreground">{adminText("(disabled)")}</span> : null}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentCategoryDisabled ? (
                  <p className="text-xs text-amber-600">{adminText("This category is disabled. Choose an active one to move the service.")}</p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="displayOrder">{adminText("Display Order")}</Label>
                <Input
                  id="displayOrder"
                  type="number"
                  min="0"
                  value={form.displayOrder}
                  onChange={(e) => patch({ displayOrder: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="visibility">{adminText("Visibility")}</Label>
                <Select
                  value={form.visibility}
                  onValueChange={(value) => patch({ visibility: value as CatalogVisibility })}
                >
                  <SelectTrigger id="visibility">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">{adminText("Public")}</SelectItem>
                    <SelectItem value="unlisted">{adminText("Unlisted")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="shortDescriptionEn">{adminText("Short Description (English)")}</Label>
                <Input
                  id="shortDescriptionEn"
                  type="text"
                  value={form.shortDescriptionEn}
                  onChange={(e) => patch({ shortDescriptionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shortDescriptionAr">{adminText("Short Description (Arabic)")}</Label>
                <Input
                  id="shortDescriptionAr"
                  type="text"
                  dir="rtl"
                  value={form.shortDescriptionAr}
                  onChange={(e) => patch({ shortDescriptionAr: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="descriptionEn">{adminText("Description (English)")}</Label>
                <Textarea
                  id="descriptionEn"
                  rows={3}
                  value={form.descriptionEn}
                  onChange={(e) => patch({ descriptionEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="descriptionAr">{adminText("Description (Arabic)")}</Label>
                <Textarea
                  id="descriptionAr"
                  rows={3}
                  dir="rtl"
                  value={form.descriptionAr}
                  onChange={(e) => patch({ descriptionAr: e.target.value })}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-6">
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox checked={form.isActive} onCheckedChange={(checked) => patch({ isActive: checked === true })} />
                <span className="text-sm">{adminText("Enabled for providers")}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox checked={form.isFeatured} onCheckedChange={(checked) => patch({ isFeatured: checked === true })} />
                <span className="text-sm">{adminText("Featured")}</span>
              </label>
            </div>
          </FormSection>

          {/* Provider Types */}
          <FormSection
            icon={Briefcase}
            title={adminText("Eligible Provider Types")}
            description={adminText("Which professional categories may offer this service.")}
            className="lg:col-span-2"
          >
            {eligibleProfessions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-card/60 px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">{adminText("No provider types available")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{adminText("Define provider types first, then assign them here.")}</p>
              </div>
            ) : (
              <div className="grid max-h-56 gap-1.5 overflow-y-auto rounded-lg border border-border bg-card p-2 sm:grid-cols-2">
                {eligibleProfessions.map((profession) => (
                  <label
                    key={profession.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-secondary/60"
                  >
                    <Checkbox
                      checked={form.professionIds.includes(profession.id)}
                      onCheckedChange={(checked) => toggleProfession(profession.id, checked === true)}
                    />
                    <span className="truncate">
                      {profession.nameEn} <span className="text-muted-foreground">({profession.code})</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </FormSection>

          {/* Requirements */}
          <FormSection
            icon={ClipboardList}
            title={adminText("Requirements")}
            description={adminText("Minimum qualifications a provider must meet.")}
            className="lg:col-span-2"
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="experienceYears">{adminText("Minimum Years of Experience")}</Label>
                  <Input
                    id="experienceYears"
                    type="number"
                    min="0"
                    value={form.experienceYears}
                    onChange={(e) => patch({ experienceYears: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{adminText("Qualifications")}</Label>
                  <StringListEditor
                    values={form.qualifications}
                    onChange={(next) => patch({ qualifications: next })}
                    placeholder={adminText("e.g. Nursing degree")}
                    addLabel={adminText("Add qualification")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{adminText("Skills")}</Label>
                  <StringListEditor
                    values={form.skills}
                    onChange={(next) => patch({ skills: next })}
                    placeholder={adminText("e.g. Wound care")}
                    addLabel={adminText("Add skill")}
                  />
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{adminText("Certificates")}</Label>
                  <StringListEditor
                    values={form.certificates}
                    onChange={(next) => patch({ certificates: next })}
                    placeholder={adminText("e.g. BLS certificate")}
                    addLabel={adminText("Add certificate")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{adminText("Additional Requirements")}</Label>
                  <BilingualListEditor
                    values={form.additional}
                    onChange={(next) => patch({ additional: next })}
                    placeholderEn="e.g. Must follow the treating physician's wound care instructions"
                    placeholderAr="مثال: يجب الالتزام بتعليمات الطبيب المعالج"
                    addLabel={adminText("Add requirement")}
                  />
                  <p className="text-xs text-muted-foreground">{adminText("Add each requirement in English and Arabic. Fill at least one language; translations are never generated automatically.")}</p>
                </div>
              </div>
            </div>

            {/* Documents */}
            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between">
                <Label>{adminText("Required Documents")}</Label>
                <Button type="button" variant="outline" size="sm" onClick={addDocument}>
                  <Plus className="h-4 w-4" />{adminText("Add document")}</Button>
              </div>
              {form.documents.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-card/60 px-4 py-4 text-center">
                  <p className="text-xs text-muted-foreground">{adminText("No documents required")}</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {form.documents.map((doc, index) => (
                    <li key={doc.rowId} className="rounded-lg border border-border bg-card p-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label>{adminText("Name (English)")}</Label>
                          <Input
                            type="text"
                            value={doc.nameEn}
                            onChange={(e) => updateDocument(index, { nameEn: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>{adminText("Name (Arabic)")}</Label>
                          <Input
                            type="text"
                            dir="rtl"
                            value={doc.nameAr}
                            onChange={(e) => updateDocument(index, { nameAr: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>{adminText("Description")}</Label>
                          <Input
                            type="text"
                            value={doc.description ?? ''}
                            onChange={(e) => updateDocument(index, { description: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label>{adminText("Max size (MB)")}</Label>
                          <Input
                            type="number"
                            min="1"
                            value={doc.maxSizeMb ?? ''}
                            onChange={(e) =>
                              updateDocument(index, {
                                maxSizeMb: e.target.value === '' ? undefined : parseInt(e.target.value, 10),
                              })
                            }
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-5">
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            checked={doc.required ?? false}
                            onCheckedChange={(checked) => updateDocument(index, { required: checked === true })}
                          />{adminText("Required")}</label>
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            checked={doc.expiryRequired ?? false}
                            onCheckedChange={(checked) => updateDocument(index, { expiryRequired: checked === true })}
                          />{adminText("Expiry date required")}</label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="ms-auto text-muted-foreground hover:text-destructive"
                          onClick={() => removeDocument(index)}
                        >
                          <Trash2 className="h-4 w-4" />{adminText("Remove")}</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </FormSection>

          {/* Assessment */}
          <FormSection
            icon={ShieldCheck}
            title={adminText("Assessment")}
            description={adminText("Whether providers are assessed, and how.")}
          >
            <label className="flex cursor-pointer items-center gap-2.5">
              <Checkbox
                checked={form.assessmentRequired}
                onCheckedChange={(checked) => patch({ assessmentRequired: checked === true })}
              />
              <span className="text-sm">{adminText("Assessment required before approval")}</span>
            </label>

            {form.assessmentRequired && (
              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="assessmentType">{adminText("Method")}</Label>
                  <Select
                    value={form.assessmentType}
                    onValueChange={(value) => patch({ assessmentType: value as AssessmentMethod })}
                  >
                    <SelectTrigger id="assessmentType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="practical">{adminText("Practical exam")}</SelectItem>
                      {initialData?.assessment?.defaultType === 'online' && <SelectItem value="online" disabled>{t("Online exam (legacy)", "امتحان إلكتروني (سابق)")}</SelectItem>}
                    </SelectContent>
                  </Select>
                </div>

                {form.assessmentType === 'online' ? (
                  <p className="text-sm text-muted-foreground">{t('Existing online assessment is preserved. New assessments use practical exams.', 'يتم الاحتفاظ بالتقييم الإلكتروني السابق. التقييمات الجديدة عملية.')}</p>
                ) : (
                  <div className="space-y-1.5">
                    <Label>{adminText("Practical Exam Checklist")}</Label>
                    <StringListEditor
                      values={form.practicalChecklist}
                      onChange={(next) => patch({ practicalChecklist: next })}
                      placeholder={adminText("Checklist step")}
                      addLabel={adminText("Add step")}
                      ordered
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>{adminText("Skills Assessed")}</Label>
                  <StringListEditor
                    values={form.assessmentSkills}
                    onChange={(next) => patch({ assessmentSkills: next })}
                    placeholder={adminText("e.g. Sterile technique")}
                    addLabel={adminText("Add skill")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{adminText("Assessment Criteria")}</Label>
                  <StringListEditor
                    values={form.criteria}
                    onChange={(next) => patch({ criteria: next })}
                    placeholder={adminText("e.g. Completes within 30 minutes")}
                    addLabel={adminText("Add criterion")}
                  />
                </div>
              </div>
            )}
          </FormSection>

          {/* Pricing & Booking */}
          <FormSection icon={Wallet} title={adminText("Pricing & Booking")} description={adminText("Price floor and booking defaults.")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="minPrice">{adminText("Minimum Price (EGP)")}</Label>
                <Input
                  id="minPrice"
                  type="number"
                  min="0"
                  value={form.minPrice}
                  onChange={(e) => patch({ minPrice: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="unit">{adminText("Billing Unit")}</Label>
                <Select value={form.unit} onValueChange={(value) => patch({ unit: value as PricingUnit })}>
                  <SelectTrigger id="unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRICING_UNITS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {adminText(option.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="deliveryType">{adminText("Delivery Type")}</Label>
                <Select
                  value={form.deliveryType}
                  onValueChange={(value) => patch({ deliveryType: value as DeliveryType })}
                >
                  <SelectTrigger id="deliveryType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DELIVERY_TYPES.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {adminText(option.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="estimatedDuration">{adminText("Estimated Duration (minutes)")}</Label>
                <Input
                  id="estimatedDuration"
                  type="number"
                  min="0"
                  max="1440"
                  step="1"
                  value={form.estimatedDurationMinutes}
                  onChange={(e) => patch({ estimatedDurationMinutes: parseInt(e.target.value, 10) || 0 })}
                />
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bookingEn">{adminText("Booking Instructions (English)")}</Label>
                <Textarea
                  id="bookingEn"
                  rows={2}
                  value={form.bookingInstructionsEn}
                  onChange={(e) => patch({ bookingInstructionsEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bookingAr">{adminText("Booking Instructions (Arabic)")}</Label>
                <Textarea
                  id="bookingAr"
                  rows={2}
                  dir="rtl"
                  value={form.bookingInstructionsAr}
                  onChange={(e) => patch({ bookingInstructionsAr: e.target.value })}
                />
              </div>
            </div>
          </FormSection>

          {/* Coverage */}
          <FormSection
            icon={MapPin}
            title={adminText("Geographic Coverage")}
            description={adminText("Governorates where this service is available. Leave empty for all.")}
            className="lg:col-span-2"
          >
            <div className="grid max-h-56 gap-1.5 overflow-y-auto rounded-lg border border-border bg-card p-2 sm:grid-cols-3 lg:grid-cols-4">
              {GOVERNORATES.map((governorate) => (
                <label
                  key={governorate.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-secondary/60"
                >
                  <Checkbox
                    checked={form.governorates.includes(governorate.value)}
                    onCheckedChange={(checked) => toggleGovernorate(governorate.value, checked === true)}
                  />
                  <span className="truncate">{governorate.label}</span>
                </label>
              ))}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="coverageNotesEn">{adminText("Coverage Notes (English)")}</Label>
                <Textarea
                  id="coverageNotesEn"
                  rows={2}
                  value={form.coverageNotesEn}
                  onChange={(e) => patch({ coverageNotesEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="coverageNotesAr">{adminText("Coverage Notes (Arabic)")}</Label>
                <Textarea
                  id="coverageNotesAr"
                  rows={2}
                  dir="rtl"
                  value={form.coverageNotesAr}
                  onChange={(e) => patch({ coverageNotesAr: e.target.value })}
                />
              </div>
            </div>
          </FormSection>

          {/* Publication hint */}
          <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-4 lg:col-span-2">
            <Settings2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">{initialData?.status === 'published' ? t("Saving updates the published service. Existing requests and bookings retain their snapshots.", "يحدّث الحفظ الخدمة المنشورة، وتحتفظ الطلبات والحجوزات السابقة ببياناتها.") : t("Save draft to finish later, or save & publish when all publication requirements are complete. Unlisted services and future publication dates are not shown in public browsing.", "احفظ مسودة لاستكمالها لاحقًا، أو احفظ وانشر بعد استيفاء شروط النشر. الخدمات غير المدرجة أو المجدولة للمستقبل لا تظهر في التصفح العام.")}</p>
          </div>
        </div>
      </div>

      {submitError && <p role="alert" className="shrink-0 border-t border-destructive/30 bg-destructive/5 px-5 py-3 text-sm text-destructive">{submitError}</p>}
      {/* Fixed footer */}
      <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-secondary/30 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
        <Button type="button" variant="outline" onClick={requestClose} disabled={isLoading || imageBusy}>{adminText("Cancel")}</Button>
        <Button type="submit" disabled={isLoading || imageBusy}>
          {isLoading ? adminText("Saving...") : isEditing ? adminText("Save Changes") : t("Save draft", "حفظ مسودة")}
        </Button>
        {(!initialData || initialData.status === 'draft') && (
          <Button type="submit" value="publish" disabled={isLoading || imageBusy}>{t("Save & publish", "حفظ ونشر")}</Button>
        )}
      </footer>
    </form>
    <ConfirmationDialog
      open={discardConfirmOpen}
      title={adminText("Discard unsaved service draft?")}
      description={t('You have an unsaved service draft. Discard it and close the form?', 'لديك مسودة خدمة غير محفوظة. هل تريد تجاهلها وإغلاق النموذج؟')}
      confirmLabel={t('Discard draft', 'تجاهل المسودة')}
      cancelLabel={adminText("Cancel")}
      destructive
      onOpenChange={setDiscardConfirmOpen}
      onConfirm={() => {
        clearDraft();
        setDiscardConfirmOpen(false);
        onClose();
      }}
    />
    </>
  );
}
