'use client';
import { useState } from 'react';
import { Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { serviceRoute, applicationRoute } from '../../constants/routes';
import { serviceName, serviceShortDescription, categoryName, deliveryTypeKey } from '../../lib/catalog';
import { StatusBadge } from '../common/StatusBadge';
import { applicationStatusTone } from '../applications/status';

export function ServiceCard({ service }) {
  const t = useTranslations('provider.serviceWorkspace');
  const tc = useTranslations('provider.catalog');
  const ta = useTranslations('provider.applications');
  const locale = useLocale();
  const [failed,setFailed] = useState(false);
  return <li className={cn('overflow-hidden rounded-2xl border flex flex-col',tokens.surface,tokens.border)}>
    <div className={cn('h-36 flex items-center justify-center overflow-hidden',tokens.fillBrandSoft,tokens.textBrand)}>
      {service.imageUrl && !failed ? <img src={service.imageUrl} alt="" loading="lazy" onError={()=>setFailed(true)} className="size-full object-cover"/> : <Stethoscope className="size-9"/>}
    </div>
    <div className="p-4 flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap gap-2 items-center"><StatusBadge>{tc(`delivery.${deliveryTypeKey(service.deliveryType)}`)}</StatusBadge>{service.category && <span className="text-xs">{categoryName(service.category,locale)}</span>}{service.application && <StatusBadge tone={applicationStatusTone(service.application.status)}>{ta(`status.${service.application.status}`)}</StatusBadge>}</div>
      <h2 className="font-semibold text-lg">{serviceName(service,locale)}</h2><p className={cn('text-sm line-clamp-3',tokens.textSecondary)}>{serviceShortDescription(service,locale)}</p>
      {service.readiness && !service.application && <p className="text-xs">{t('missingCount',{count:service.readiness.missingDocuments.length})}</p>}
      <div className="mt-auto flex flex-wrap gap-3"><Link className={tokens.quietLink} href={serviceRoute(service.id)}>{t('details')}</Link>{(service.application?.id || service.applicationId) && <Link className={tokens.quietLink} href={applicationRoute(service.application?.id || service.applicationId)}>{t('application')}</Link>}</div>
    </div>
  </li>;
}
