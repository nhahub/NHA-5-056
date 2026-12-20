'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { RequestSheet } from './RequestSheet';

/**
 * Picks the request up where the visitor left it: the sheet's sign-in link comes back with `?request=<service id>`
 * (or `?request=open` for an open request), and this reopens that sheet right away. Closing it drops the
 * parameter, so a refresh does not open it again. Render it inside <Suspense> (it reads the search params).
 */
export function RequestOnArrival({ services, provider = null }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const wanted = params.get('request');
  const service = !wanted ? null : provider ? services.find((item) => String(item.id) === wanted) : wanted === 'open' ? services[0] : null;
  if (!service) return null;

  return (
    <RequestSheet
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) router.replace(pathname, { scroll: false });
      }}
      service={service}
      provider={provider}
      returnTo={`${pathname}?request=${provider ? service.id : 'open'}`}
    />
  );
}
