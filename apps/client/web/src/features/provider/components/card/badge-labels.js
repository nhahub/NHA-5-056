import { districtLabel, governorateLabel } from '../../constants/egypt-areas';

/**
 * All badge text, built from a translator for the "provider.card" namespace.
 * Works with useTranslations (client) and getTranslations (server), so the badge itself stays hook-free.
 */
export function badgeLabels(t, model, locale) {
  // The badge is small: district names only ("سموحة، رشدي +1"), the governorate when there is no district.
  const shown = model.areas
    .slice(0, 2)
    .map((area) => (area.city ? districtLabel(area.city, locale) : governorateLabel(area.governorate, locale)));
  const extra = model.areas.length - shown.length;
  const separator = locale === 'ar' ? '، ' : ', ';

  return {
    brand: t('brand'),
    role: t('role'),
    profession: t(`profession.${model.professionKey}`),
    verified: model.verified ? t('verified') : t('pending'),
    scan: t('scan'),
    qrAlt: t('qrAlt', { name: model.name }),
    qrPending: t('qrPending'),
    serves: t('serves'),
    areas: shown.length ? `${shown.join(separator)}${extra > 0 ? ` +${extra}` : ''}` : '',
    license: model.licenseLast4 ? t('license', { last4: model.licenseLast4 }) : null,
    issued: t('issued'),
    flip: t('flip'),
    flipBack: t('flipBack'),
    open: t('open'),
    roleDescription: t('roleDescription'),
    cardLabel: t('cardLabel', { name: model.name }),
  };
}
