import 'server-only';
import { cache } from 'react';
import { serverApiRequest } from '@/lib/api/server';
import { adaptPublicProvider, adaptPublicProviders } from './adapters';
import { PROVIDER_ENDPOINTS as E } from './provider-endpoints';

/** Avoid cross-request caching of moderation-sensitive profile data. */

export const getPublicProvider = cache(async (id) => {
  try {
    return adaptPublicProvider(await serverApiRequest(E.publicProvider.path(id), {
      cache: 'no-store',
    }));
  } catch (error) {
    if (error?.status === 404) return null;
    throw error;
  }
});

/** Active public sitemap endpoint; transport and contract errors propagate. */
export async function getPublicProviders() {
  return adaptPublicProviders(await serverApiRequest(E.publicProviders.path(), {
    next: { revalidate: 3600, tags: ['providers'] },
  }));
}
