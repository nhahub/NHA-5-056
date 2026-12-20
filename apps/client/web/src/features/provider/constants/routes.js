export const PROVIDER_ROUTES = Object.freeze({
  home: '/provider',
  setup: '/provider/setup',
  requests: '/provider/requests',
  visits: '/provider/visits',
  messages: '/provider/messages',
  schedule: '/provider/schedule',
  services: '/provider/services',
  newService: '/provider/services',
  profile: '/provider/profile',
  documents: '/provider/documents',
  applications: '/provider/applications',
  assessments: '/provider/assessments',
  availability: '/provider/availability',
});

export const setupStepRoute = (step) => `${PROVIDER_ROUTES.setup}/${step}`;
export const visitRoute = (id) => `${PROVIDER_ROUTES.visits}/${id}`;
export const serviceRoute = (id) => `${PROVIDER_ROUTES.services}/${id}`;
export const applicationRoute = (id) => `/provider/applications/${id}`;

/** Public, indexable provider profile: /providers/<name-slug>-<id> */
export const PUBLIC_PROVIDERS_BASE = '/providers';

/** Cookie that remembers the collapsed sidebar, read on the server so the first paint is right. */
export const SIDEBAR_COOKIE = 'tabibi-sidebar';
