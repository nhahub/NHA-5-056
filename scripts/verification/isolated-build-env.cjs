'use strict';
// Only used for the clean, synthetic acceptance build. Never read real deployment URLs.
function isolatedBuildEnv(app) {
  if (app === 'apps/client/web') return {
    NODE_ENV: 'production',
    CLIENT_API_URL: 'http://127.0.0.1:5000/api',
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3000',
  };
  if (app === 'apps/admin/web') return {
    NODE_ENV: 'production',
    VITE_API_BASE_URL: '/api/v1',
    VITE_PROXY_TARGET: 'http://127.0.0.1:5001',
  };
  throw new Error('Unknown isolated frontend build target');
}
module.exports = { isolatedBuildEnv };
