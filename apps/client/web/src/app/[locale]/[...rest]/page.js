import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';

export default async function LocaleCatchAllPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  notFound();
}
