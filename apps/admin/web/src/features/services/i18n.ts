import { useCallback, useSyncExternalStore } from 'react';
import { resolveAdminMessage } from './adminMessages';

export type AdminLocale = 'en' | 'ar';

const STORAGE_KEY = 'tabibi_admin_locale';

function readStoredLocale(): AdminLocale {
  if (typeof window === 'undefined') return 'en';
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

function applyDocumentLocale(locale: AdminLocale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

const listeners = new Set<() => void>();
let currentLocale: AdminLocale = readStoredLocale();
export function getAdminLocale(): AdminLocale { return currentLocale; }
export function initializeAdminLocale() { applyDocumentLocale(currentLocale); }
function subscribeLocale(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
export function setAdminLocale(next: AdminLocale) {
  currentLocale = next;
  if (typeof window !== 'undefined') {
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* storage disabled */ }
  }
  applyDocumentLocale(next);
  listeners.forEach(cb => cb());
}
/** Only for known system-authored UI messages, never arbitrary user content. */
export function adminMessage(key: string, locale: AdminLocale = currentLocale, params?: Record<string, string | number>): string {
  return resolveAdminMessage(key, locale, params);
}
export function useAdminLocale() {
  const locale = useSyncExternalStore(subscribeLocale, getAdminLocale, getAdminLocale);
  const toggleLocale = useCallback(() => setAdminLocale(currentLocale === 'en' ? 'ar' : 'en'), []);
  return {
    locale, isRtl: locale === 'ar', setLocale: setAdminLocale, toggleLocale,
    t: useCallback((en: string, ar: string) => locale === 'ar' ? ar : en, [locale]),
    text: useCallback((key: string, params?: Record<string, string | number>) => adminMessage(key, locale, params), [locale]),
  };
}

export const SERVICE_APPLICATION_STATUS_TEXT: Record<string, { en: string; ar: string }> = {
  draft: { en: 'Draft', ar: 'مسودة' },
  new: { en: 'New', ar: 'جديد' },
  submitted: { en: 'New', ar: 'جديد' },
  requested: { en: 'New', ar: 'جديد' },
  under_review: { en: 'Under Review', ar: 'قيد المراجعة' },
  action_required: { en: 'Action Required', ar: 'مطلوب إجراء' },
  requirements_incomplete: { en: 'Action Required', ar: 'مطلوب إجراء' },
  resubmitted_pending_review: { en: 'Resubmitted — Pending Review', ar: 'أُعيد الإرسال للمراجعة' },
  assessment_pending: { en: 'Assessment Pending', ar: 'بانتظار جدولة التقييم' },
  assessment_scheduled: { en: 'Assessment Scheduled', ar: 'تم جدولة التقييم' },
  in_assessment: { en: 'Assessment Scheduled', ar: 'تم جدولة التقييم' },
  assessment_in_progress: { en: 'Assessment In Progress', ar: 'التقييم قيد التنفيذ' },
  passed: { en: 'Assessment Passed', ar: 'اجتاز التقييم' },
  failed: { en: 'Failed', ar: 'لم يجتز التقييم' },
  approved: { en: 'Approved', ar: 'معتمد' },
  rejected: { en: 'Rejected', ar: 'مرفوض' },
  revoked: { en: 'Revoked', ar: 'ملغى الاعتماد' },
};

export const ASSESSMENT_TYPE_TEXT: Record<string, { en: string; ar: string }> = {
  practical: { en: 'Practical Exam', ar: 'امتحان عملي' },
  online: { en: 'Online Exam', ar: 'امتحان إلكتروني' },
  none: { en: 'No Assessment', ar: 'بدون تقييم' },
};

export const ASSESSMENT_STATUS_TEXT: Record<string, { en: string; ar: string }> = {
  not_required: { en: 'Not Required', ar: 'غير مطلوب' },
  pending: { en: 'Pending', ar: 'قيد الانتظار' },
  scheduled: { en: 'Scheduled', ar: 'مجدول' },
  confirmed: { en: 'Confirmed', ar: 'مؤكد' },
  in_progress: { en: 'In Progress', ar: 'جاري التنفيذ' },
  completed: { en: 'Completed', ar: 'مكتمل' },
  cancelled: { en: 'Cancelled', ar: 'ملغي' },
  absent: { en: 'Absent', ar: 'غائب' },
  rescheduled: { en: 'Rescheduled', ar: 'أُعيد جدولته' },
};

export const DOCUMENT_STATUS_TEXT: Record<string, { en: string; ar: string }> = {
  missing: { en: 'Missing', ar: 'ناقص' },
  pending: { en: 'Pending Review', ar: 'بانتظار المراجعة' },
  pending_review: { en: 'Pending Review', ar: 'بانتظار المراجعة' },
  resubmitted_pending_review: { en: 'Resubmitted — Pending Review', ar: 'نسخة بديلة بانتظار المراجعة' },
  accepted: { en: 'Accepted', ar: 'مقبول' },
  approved: { en: 'Accepted', ar: 'مقبول' },
  rejected: { en: 'Rejected — Replacement Required', ar: 'مرفوض — مطلوب استبدال' },
  replacement_required: { en: 'Replacement Required', ar: 'مطلوب استبدال' },
};

export const ATTEMPT_STATUS_TEXT: Record<string, { en: string; ar: string }> = {
  in_progress: { en: 'In Progress', ar: 'قيد الإجابة' },
  submitted: { en: 'Awaiting Grading', ar: 'بانتظار التصحيح' },
  graded: { en: 'Graded', ar: 'تم التصحيح' },
  expired: { en: 'Expired', ar: 'منتهي الوقت' },
};

export function localizeMap(
  map: Record<string, { en: string; ar: string }>,
  key: string | null | undefined,
  locale: AdminLocale,
): string {
  if (!key) return locale === 'ar' ? '—' : '—';
  const entry = map[key];
  if (entry) return locale === 'ar' ? entry.ar : entry.en;
  return adminMessage(key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()), locale);
}

export function localizedBilingualName(
  item: { nameEn?: string | null; nameAr?: string | null } | null | undefined,
  locale: AdminLocale,
): string {
  if (!item) return '—';
  return (locale === 'ar' ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) || '—';
}
