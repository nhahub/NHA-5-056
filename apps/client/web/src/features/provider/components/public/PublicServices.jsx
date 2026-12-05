import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { serviceName,serviceShortDescription } from '../../lib/catalog';
import { ServiceImage } from '@/features/service-catalog/components/ServiceImage';
export async function PublicServices({services,locale}){
 const t=await getTranslations({locale,namespace:'patient.discovery'});
 return <section id="approved-services" className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('approvedServices')}</h2>{!services?.length?<p className="mt-3 text-sm text-content-secondary">{t('noServices')}</p>:<ul className="mt-4 space-y-3">{services.map(service=><li key={service.id} className="flex items-center gap-3 rounded-xl border border-line p-3"><ServiceImage url={service.imageUrl} className="size-16 shrink-0 rounded-lg"/><div className="min-w-0"><Link href={`/services/${service.id}`} className="font-medium text-primary hover:underline">{serviceName(service,locale)}</Link><p className="line-clamp-2 text-sm text-content-secondary">{serviceShortDescription(service,locale)}</p></div></li>)}</ul>}</section>;
}
