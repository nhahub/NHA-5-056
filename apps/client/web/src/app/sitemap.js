import { getPublicProviders } from '@/features/provider/api/provider-server';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { SITE_URL } from '@/lib/site';
import { serverApiRequest } from '@/lib/api/server';
import { ApiError } from '@/lib/api/client';

export const revalidate = 3600;

const absolute = (path) => `${SITE_URL}${encodeURI(path)}`;

/** Fetch published services from the catalog API */
async function getPublishedServices() {
  const services = [];
  for (let page = 1; ; page += 1) {
    const res = await serverApiRequest('/catalog/services', { query: { page, limit: 50 }, next: { revalidate: 3600 } });
    if (!Array.isArray(res?.data?.services) || !Number.isFinite(res.total) || res.page !== page || !Number.isInteger(res.limit) || res.limit < 1) {
      throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid catalog pagination response.' });
    }
    services.push(...res.data.services);
    if (page * res.limit >= res.total) return services;
  }
}

/** Home + services + providers page + every approved provider's public page in both languages. */
export default async function sitemap() {
  const home = {
    url: absolute(getPathname({ href: '/', locale: routing.defaultLocale })),
    alternates: { languages: Object.fromEntries(routing.locales.map((locale) => [locale, absolute(getPathname({ href: '/', locale }))])) },
  };

  // Services listing page
  const servicesPage = {
    url: absolute(getPathname({ href: '/services', locale: routing.defaultLocale })),
    changeFrequency: 'daily',
    alternates: { languages: Object.fromEntries(routing.locales.map((locale) => [locale, absolute(getPathname({ href: '/services', locale }))])) },
  };

  // Providers search page
  const providersPage = {
    url: absolute(getPathname({ href: '/providers', locale: routing.defaultLocale })),
    changeFrequency: 'weekly',
    alternates: { languages: Object.fromEntries(routing.locales.map((locale) => [locale, absolute(getPathname({ href: '/providers', locale }))])) },
  };

  const informationalPages = ['/about', '/contact'].map((href) => ({
    url: absolute(getPathname({ href, locale: routing.defaultLocale })),
    changeFrequency: 'monthly',
    alternates: {
      languages: Object.fromEntries(routing.locales.map((locale) => [
        locale,
        absolute(getPathname({ href, locale })),
      ])),
    },
  }));

  // Individual service pages
  const services = await getPublishedServices();
  const servicePages = services.map((service) => ({
    url: absolute(getPathname({ href: `/services/${service.id}`, locale: routing.defaultLocale })),
    lastModified: service.updatedAt ?? undefined,
    changeFrequency: 'weekly',
    alternates: {
      languages: Object.fromEntries(routing.locales.map((locale) => [locale, absolute(getPathname({ href: `/services/${service.id}`, locale }))])),
    },
  }));

  // Individual provider pages
  const providers = await getPublicProviders();
  const providerPages = providers.map((provider) => {
    const path = publicProfilePath(provider);
    return {
      url: absolute(getPathname({ href: path, locale: routing.defaultLocale })),
      lastModified: provider.updatedAt ?? undefined,
      changeFrequency: 'weekly',
      alternates: {
        languages: Object.fromEntries(routing.locales.map((locale) => [locale, absolute(getPathname({ href: path, locale }))])),
      },
    };
  });

  const communityPages=[];
  if(process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true') {
    communityPages.push(...routing.locales.map(locale=>({url:absolute(getPathname({href:'/community',locale})),changeFrequency:'daily'})));
    try { const cats=await serverApiRequest('/community/categories',{cache:'no-store'});for(const cat of cats.data)for(const locale of routing.locales)communityPages.push({url:absolute(getPathname({href:`/community/c/${cat.slug}`,locale}))});let cursor; for(let page=0;page<100;page++) {
      const response=await serverApiRequest('/community/sitemap',{query:{limit:100,cursor},cache:'no-store'});
      const data=response.data;
      for(const post of data.items) communityPages.push({url:absolute(getPathname({href:`/community/post/${post.id}`,locale:post.language})),lastModified:post.updatedAt});
      cursor=data.nextCursor; if(!cursor)break;
    }}catch { /* Core sitemap remains available if community is unavailable. */ }
  }
  return [home, servicesPage, providersPage, ...informationalPages, ...servicePages, ...providerPages,...communityPages];
}
