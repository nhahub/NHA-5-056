import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.js');

import { API_PROXY_PATH, resolveApiConfig } from './src/lib/api/config.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: (process.env.NEXT_PUBLIC_PHOTO_HOSTS || '').split(',').map(host => host.trim()).filter(Boolean).map(hostname => ({ protocol: 'https', hostname })),
  },
  outputFileTracingIncludes: {
    '/api/og/providers/[id]': ['./src/features/provider/og/fonts/**', './public/images/brand/wordmark-on-dark.png', './public/images/brand/icon.png'],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // The browser only talks to /api/v1 on our own origin. Next forwards it to the Client API,
  // so the session cookie stays first-party and no CORS is needed.
  async rewrites() {
    const { baseUrl: apiUrl, origin: apiOrigin } = resolveApiConfig(process.env);

    return [
      { source: `${API_PROXY_PATH}/:path*`, destination: `${apiUrl}/:path*` },
      { source: '/uploads/:path*', destination: `${apiOrigin}/uploads/:path*` },
    ];
  },
};

export default withNextIntl(nextConfig);
