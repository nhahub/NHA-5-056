/**
 * Governorates and main districts. The English name is the stored value (as in the Client API examples);
 * the Arabic name is for display. Districts are listed for the launch cities; elsewhere the provider types them.
 */
export const GOVERNORATES = Object.freeze([
  { value: 'Alexandria', ar: 'الإسكندرية' },
  { value: 'Cairo', ar: 'القاهرة' },
  { value: 'Giza', ar: 'الجيزة' },
  { value: 'Qalyubia', ar: 'القليوبية' },
  { value: 'Beheira', ar: 'البحيرة' },
  { value: 'Dakahlia', ar: 'الدقهلية' },
  { value: 'Sharqia', ar: 'الشرقية' },
  { value: 'Gharbia', ar: 'الغربية' },
  { value: 'Monufia', ar: 'المنوفية' },
  { value: 'Kafr El Sheikh', ar: 'كفر الشيخ' },
  { value: 'Damietta', ar: 'دمياط' },
  { value: 'Port Said', ar: 'بورسعيد' },
  { value: 'Ismailia', ar: 'الإسماعيلية' },
  { value: 'Suez', ar: 'السويس' },
  { value: 'Faiyum', ar: 'الفيوم' },
  { value: 'Beni Suef', ar: 'بني سويف' },
  { value: 'Minya', ar: 'المنيا' },
  { value: 'Asyut', ar: 'أسيوط' },
  { value: 'Sohag', ar: 'سوهاج' },
  { value: 'Qena', ar: 'قنا' },
  { value: 'Luxor', ar: 'الأقصر' },
  { value: 'Aswan', ar: 'أسوان' },
  { value: 'Red Sea', ar: 'البحر الأحمر' },
  { value: 'New Valley', ar: 'الوادي الجديد' },
  { value: 'Matrouh', ar: 'مطروح' },
  { value: 'North Sinai', ar: 'شمال سيناء' },
  { value: 'South Sinai', ar: 'جنوب سيناء' },
]);

export const DISTRICTS = Object.freeze({
  Alexandria: [
    { value: 'Smouha', ar: 'سموحة' },
    { value: 'Sidi Gaber', ar: 'سيدي جابر' },
    { value: 'Sporting', ar: 'سبورتنج' },
    { value: 'Roushdy', ar: 'رشدي' },
    { value: 'Stanley', ar: 'ستانلي' },
    { value: 'Gleem', ar: 'جليم' },
    { value: 'Sidi Bishr', ar: 'سيدي بشر' },
    { value: 'Miami', ar: 'ميامي' },
    { value: 'Asafra', ar: 'العصافرة' },
    { value: 'Mandara', ar: 'المندرة' },
    { value: 'Montaza', ar: 'المنتزه' },
    { value: 'Ibrahimia', ar: 'الإبراهيمية' },
    { value: 'Camp Shezar', ar: 'كامب شيزار' },
    { value: 'Moharam Bek', ar: 'محرم بك' },
    { value: 'Mansheya', ar: 'المنشية' },
    { value: 'Agami', ar: 'العجمي' },
    { value: 'Amreya', ar: 'العامرية' },
    { value: 'Borg El Arab', ar: 'برج العرب' },
  ],
  Cairo: [
    { value: 'Nasr City', ar: 'مدينة نصر' },
    { value: 'Heliopolis', ar: 'مصر الجديدة' },
    { value: 'Maadi', ar: 'المعادي' },
    { value: 'New Cairo', ar: 'القاهرة الجديدة' },
    { value: 'Rehab', ar: 'الرحاب' },
    { value: 'Madinaty', ar: 'مدينتي' },
    { value: 'Shorouk', ar: 'الشروق' },
    { value: 'Mokattam', ar: 'المقطم' },
    { value: 'Zamalek', ar: 'الزمالك' },
    { value: 'Downtown', ar: 'وسط البلد' },
    { value: 'Shubra', ar: 'شبرا' },
    { value: 'Ain Shams', ar: 'عين شمس' },
    { value: 'Abbassia', ar: 'العباسية' },
    { value: 'Zeitoun', ar: 'الزيتون' },
    { value: 'Helwan', ar: 'حلوان' },
  ],
  Giza: [
    { value: 'Dokki', ar: 'الدقي' },
    { value: 'Mohandessin', ar: 'المهندسين' },
    { value: 'Agouza', ar: 'العجوزة' },
    { value: 'Haram', ar: 'الهرم' },
    { value: 'Faisal', ar: 'فيصل' },
    { value: '6th of October', ar: 'السادس من أكتوبر' },
    { value: 'Sheikh Zayed', ar: 'الشيخ زايد' },
    { value: 'Imbaba', ar: 'إمبابة' },
    { value: 'Omraniya', ar: 'العمرانية' },
    { value: 'Hadayek al-Ahram', ar: 'حدائق الأهرام' },
  ],
});

const normalizeGovKey = (value) => String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
const GOVERNORATE_BY_VALUE = new Map(GOVERNORATES.map((item) => [item.value, item]));
const GOVERNORATE_BY_NORM = new Map(GOVERNORATES.map((item) => [normalizeGovKey(item.value), item]));
const DISTRICT_BY_VALUE = new Map(Object.values(DISTRICTS).flat().map((item) => [item.value, item]));

export function governorateLabel(value, locale) {
  const item = GOVERNORATE_BY_VALUE.get(value) || GOVERNORATE_BY_NORM.get(normalizeGovKey(value));
  if (!item) return value;
  return locale === 'ar' ? item.ar : item.value;
}

export function districtLabel(value, locale) {
  const item = DISTRICT_BY_VALUE.get(value);
  return item && locale === 'ar' ? item.ar : value;
}

/** "سموحة، الإسكندرية" */
export function areaLabel(area, locale) {
  if (!area) return '';
  const parts = [area.city && districtLabel(area.city, locale), area.governorate && governorateLabel(area.governorate, locale)];
  return parts.filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
}
