import { governorateLabel } from '../constants/egypt-areas';

/** Pick the Arabic field when the UI is Arabic and it isn't empty; fall back to the other language. */
export function pickLocalized(ar, en, locale) {
  if (locale === 'ar') return ar || en || '';
  return en || ar || '';
}

export function serviceName(service, locale) {
  return pickLocalized(service?.nameAr, service?.nameEn, locale);
}

export function serviceShortDescription(service, locale) {
  return pickLocalized(service?.shortDescriptionAr, service?.shortDescriptionEn, locale);
}

export function serviceDescription(service, locale) {
  return pickLocalized(service?.descriptionAr, service?.descriptionEn, locale);
}

export function categoryName(category, locale) {
  return pickLocalized(category?.nameAr, category?.nameEn, locale);
}

export function providerTypeNames(providerTypes = [], locale) {
  return providerTypes.map((item) => pickLocalized(item.nameAr, item.nameEn, locale)).filter(Boolean);
}

/** Additional requirements are { nameAr, nameEn }; drop the ones empty in both languages. */
export function additionalRequirementLabels(items = [], locale) {
  return items.map((item) => pickLocalized(item.nameAr, item.nameEn, locale)).filter(Boolean);
}

export function coverageText(governorates = [], locale) {
  return governorates.map((value) => governorateLabel(value, locale)).join(locale === 'ar' ? '، ' : ', ');
}

export { deliveryTypeKey } from './delivery-type.mjs';

/** i18n key inside provider.catalog.assessment.* */
export function assessmentTypeKey(type) {
  if (type === 'online') return 'online';
  if (type === 'practical') return 'practical';
  return 'none';
}

/** i18n key inside provider.catalog.units.* */
export function pricingUnitKey(unit) {
  if (unit === 'hour') return 'hour';
  if (unit === 'session') return 'session';
  return 'visit';
}

/** "experience_below:3" → { kind: 'experience_below', value: '3' } */
export function parseBlocker(code) {
  const [kind, value] = String(code ?? '').split(':');
  return { kind, value: value ?? null };
}
