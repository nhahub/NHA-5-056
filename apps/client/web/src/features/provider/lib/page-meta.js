import { getTranslations } from 'next-intl/server';

/** Title for a provider page from provider.meta.<key>; the root layout adds "| طبيبي جو". */
export async function providerPageMeta(params, key) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'provider.meta' });
  return { title: t(key) };
}
