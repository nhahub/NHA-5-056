/** Public canonical origin. Keep compatibility with the existing deployment's legacy variable name. */
import { resolveSiteUrl } from './api/config.mjs';

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXT_PUBLIC_APP_URL, process.env.NODE_ENV);
