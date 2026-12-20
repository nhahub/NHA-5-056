import { queryErrorDetails, queryErrorMessage } from '@/lib/queryError';
import { getAdminLocale } from './i18n';

const reasons: Record<string, [string, string]> = {
  category_missing: ['Choose a category', 'اختر تصنيفًا'],
  category_not_found: ['The category no longer exists', 'التصنيف غير موجود'],
  category_inactive: ['Choose an active category', 'اختر تصنيفًا نشطًا'],
  provider_types_missing: ['Select at least one provider type', 'اختر نوع مقدم خدمة واحدًا على الأقل'],
  provider_types_invalid: ['Replace missing or draft provider types', 'استبدل أنواع مقدمي الخدمة غير الموجودة أو المسودة'],
  min_price_missing: ['Enter a minimum price greater than zero', 'أدخل حدًا أدنى للسعر أكبر من صفر'],
  pricing_unit_missing: ['Select a pricing unit', 'حدد وحدة التسعير'],
  duration_missing: ['Enter a duration from 5 to 1440 minutes', 'أدخل مدة من 5 إلى 1440 دقيقة'],
  description_missing: ['Enter an Arabic description', 'أدخل وصفًا بالعربية'],
};
export function publicationReason(reason: string) {
  return reasons[reason]?.[getAdminLocale() === 'ar' ? 1 : 0] ?? reason;
}
export function catalogError(error: unknown, fallback: string) {
  const details = queryErrorDetails(error);
  return details.length ? details.map(publicationReason).join(' • ') : queryErrorMessage(error, fallback);
}
