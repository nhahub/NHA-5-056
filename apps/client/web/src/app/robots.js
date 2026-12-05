import { SITE_URL } from '@/lib/site';

/**
 * Private areas are kept out of search. Note "/provider/" (with the slash) and "/provider$":
 * a bare "/provider" rule would also block the public "/providers/..." pages.
 */
export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/patient$', '/patient/', '/en/patient$', '/en/patient/', '/provider$', '/provider/', '/en/provider$', '/en/provider/', '/auth', '/en/auth', '/api/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
