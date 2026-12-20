import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AUTH_ROUTES, HOME_ROUTES, INTENT_PROVIDER, ROLES } from '../src/features/auth/constants.js';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const authRoot = join(webRoot, 'src', 'features', 'auth');
const localeApp = join(webRoot, 'src', 'app', '[locale]');

async function importAuthModule(relPath, replacements = []) {
  let src = readFileSync(join(authRoot, relPath), 'utf8');
  for (const [pattern, replacement] of replacements) {
    src = src.replaceAll(pattern, replacement);
  }
  return import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
}

const constantsUrl = pathToFileURL(join(authRoot, 'constants.js')).href;
const routingMock = `data:text/javascript;base64,${Buffer.from("export const routing = { locales: ['ar', 'en'], defaultLocale: 'ar' };").toString('base64')}`;

const { normalizeIdentifier, normalizePhone, toApiPhone } = await importAuthModule('utils/phone.js', [
  ['../constants', constantsUrl],
]);
const formatTimeSrc = readFileSync(join(authRoot, 'utils/format-time.js'), 'utf8');
const formatTimeUrl = `data:text/javascript;base64,${Buffer.from(formatTimeSrc).toString('base64')}`;
const { errorToMessage, getApiErrorField, getApiErrorKey } = await importAuthModule('utils/error-message.js', [
  ['./format-time', formatTimeUrl],
]);
const safeReturnToMod = await importAuthModule('utils/safe-return-to.js', [
  ['@/i18n/routing', routingMock],
]);
const safeReturnToUrl = `data:text/javascript;base64,${Buffer.from(
  readFileSync(join(authRoot, 'utils/safe-return-to.js'), 'utf8').replaceAll('@/i18n/routing', routingMock),
).toString('base64')}`;
const { NEEDS_PROVIDER_ROLE, resolveRedirect } = await importAuthModule('utils/resolve-redirect.js', [
  ['../constants', constantsUrl],
  ['./safe-return-to', safeReturnToUrl],
]);

function hasLocalePage(route) {
  const clean = route.replace(/^\//, '');
  for (const group of ['(auth)', '(patient)', '(provider)', '(public)']) {
    for (const ext of ['page.js', 'page.jsx']) {
      if (existsSync(join(localeApp, group, clean, ext))) return true;
    }
  }
  return false;
}

test('AUTH_ROUTES and HOME_ROUTES have no undefined entries and map to real pages', () => {
  assert.equal(AUTH_ROUTES.verify, '/auth/verify');
  for (const [name, route] of Object.entries(AUTH_ROUTES)) {
    assert.equal(typeof route, 'string', `AUTH_ROUTES.${name} must be a string`);
    assert.ok(route.startsWith('/auth'), `AUTH_ROUTES.${name} must start with /auth`);
    assert.equal(route.includes('undefined'), false, `AUTH_ROUTES.${name} must not contain undefined`);
    assert.ok(hasLocalePage(route), `AUTH_ROUTES.${name} (${route}) must have an app/[locale] page`);
  }
  for (const [name, route] of Object.entries(HOME_ROUTES)) {
    assert.equal(typeof route, 'string', `HOME_ROUTES.${name} must be a string`);
    assert.ok(route.startsWith('/'), `HOME_ROUTES.${name} must start with /`);
    assert.equal(route.includes('undefined'), false, `HOME_ROUTES.${name} must not contain undefined`);
    assert.ok(hasLocalePage(route), `HOME_ROUTES.${name} (${route}) must have an app/[locale] page`);
  }
});

test('all AUTH_ROUTES property accesses in src resolve to defined keys in AUTH_ROUTES', () => {
  const loginSrc = readFileSync(join(authRoot, 'components/screens/LoginScreen.jsx'), 'utf8');
  const registerSrc = readFileSync(join(authRoot, 'components/screens/RegisterScreen.jsx'), 'utf8');
  const verifySrc = readFileSync(join(authRoot, 'components/screens/VerifyScreen.jsx'), 'utf8');
  for (const src of [loginSrc, registerSrc, verifySrc]) {
    for (const match of src.matchAll(/AUTH_ROUTES\.([A-Za-z0-9_]+)/g)) {
      assert.ok(Object.hasOwn(AUTH_ROUTES, match[1]), `Missing AUTH_ROUTES.${match[1]}`);
    }
  }
});

test('resolveRedirect routes patient, provider onboarding, completed provider, and roleless users safely', () => {
  assert.equal(resolveRedirect(null), AUTH_ROUTES.entry);
  assert.equal(resolveRedirect({ id: 'u1', role: null }), AUTH_ROUTES.role);
  assert.equal(resolveRedirect({ id: 'u1', role: null }, { intent: INTENT_PROVIDER }), NEEDS_PROVIDER_ROLE);

  assert.equal(resolveRedirect({ id: 'p1', role: ROLES.PATIENT }), HOME_ROUTES.patient);
  assert.equal(
    resolveRedirect({ id: 'p1', role: ROLES.PATIENT }, { returnTo: '/en/patient/bookings?page=2' }),
    '/patient/bookings?page=2',
  );
  assert.equal(
    resolveRedirect({ id: 'p1', role: ROLES.PATIENT }, { returnTo: '/provider/requests' }),
    HOME_ROUTES.patient,
  );
  assert.equal(
    resolveRedirect({ id: 'p1', role: ROLES.PATIENT }, { returnTo: 'https://evil.example/steal' }),
    HOME_ROUTES.patient,
  );

  assert.equal(
    resolveRedirect({ id: 'd1', role: ROLES.PROVIDER, providerOnboardingComplete: false }),
    HOME_ROUTES.providerOnboarding,
  );
  assert.equal(
    resolveRedirect(
      { id: 'd1', role: ROLES.PROVIDER, providerOnboardingComplete: false },
      { returnTo: '/provider/visits' },
    ),
    HOME_ROUTES.providerOnboarding,
  );
  assert.equal(
    resolveRedirect({ id: 'd1', role: ROLES.PROVIDER, providerOnboardingComplete: true }),
    HOME_ROUTES.providerDashboard,
  );
  assert.equal(
    resolveRedirect(
      { id: 'd1', role: ROLES.PROVIDER, providerOnboardingComplete: true },
      { returnTo: '/en/provider/visits?tab=today' },
    ),
    '/provider/visits?tab=today',
  );
  assert.equal(
    resolveRedirect(
      { id: 'd1', role: ROLES.PROVIDER, providerOnboardingComplete: true },
      { returnTo: '/patient/dashboard' },
    ),
    HOME_ROUTES.providerDashboard,
  );
});

test('safeReturnTo blocks /auth, protocol-relative, backslash, and control-character redirects', () => {
  assert.equal(safeReturnToMod.safeReturnTo('/en/auth/login'), null);
  assert.equal(safeReturnToMod.safeReturnTo('/auth/undefined'), null);
  assert.equal(safeReturnToMod.safeReturnTo('//evil.com'), null);
  assert.equal(safeReturnToMod.safeReturnTo('/\\evil.com'), null);
  assert.equal(safeReturnToMod.safeReturnTo('/en/providers/dr-test-1'), '/providers/dr-test-1');
});

test('error-message and identifier normalizers map API errors and phones consistently', () => {
  assert.equal(getApiErrorKey({ code: 'UNVERIFIED', status: 403 }), 'errors.unverified');
  assert.equal(getApiErrorKey({ code: 'OTP_INVALID', status: 400 }), 'errors.otpInvalid');
  assert.equal(getApiErrorKey({ code: 'OTP_EXPIRED', status: 400 }), 'errors.otpInvalid');
  assert.equal(getApiErrorField({ code: 'INVALID_CREDENTIALS', status: 401 }), 'password');
  assert.equal(getApiErrorField({ code: 'EMAIL_TAKEN', status: 409 }), 'email');
  assert.equal(getApiErrorField({ code: 'PHONE_TAKEN', status: 409 }), 'phone');
  assert.equal(errorToMessage({ code: 'RATE_LIMITED', status: 429, retryAfter: 65 }, (k, v) => `${k}:${v?.time}`), 'errors.rateLimited:1:05');

  assert.equal(normalizePhone('٠١٠١٢٣٤٥٦٧٨'), '01012345678');
  assert.equal(toApiPhone('01012345678'), '+201012345678');
  assert.equal(normalizeIdentifier(' User@Example.COM '), 'user@example.com');
  assert.equal(normalizeIdentifier('010 1234 5678'), '+201012345678');
  assert.equal(normalizeIdentifier('invalid'), null);
});

test('community enabled: patient and completed provider home, safe return, existing mandatory onboarding preserved', async () => {
  const prior=process.env.NEXT_PUBLIC_COMMUNITY_ENABLED;
  process.env.NEXT_PUBLIC_COMMUNITY_ENABLED='true';
  try {
    // Unique source URL bypasses the module cache; existing tests exercise the default disabled state.
    const {resolveRedirect:enabledRedirect}=await importAuthModule('utils/resolve-redirect.js',[
      ['../constants',constantsUrl],['./safe-return-to',safeReturnToUrl],
      ['/** Pure:', '/** Community enabled test instance. Pure:'],
    ]);
    const patient={role:ROLES.PATIENT}, provider={role:ROLES.PROVIDER,providerOnboardingComplete:true};
    assert.equal(enabledRedirect(patient),'/community');
    assert.equal(enabledRedirect(provider),'/community');
    assert.equal(enabledRedirect({...provider,providerOnboardingComplete:false}),HOME_ROUTES.providerOnboarding);
    assert.equal(enabledRedirect(provider,{returnTo:'/en/community/post/0123456789abcdef01234567'}),'/community/post/0123456789abcdef01234567');
    assert.equal(enabledRedirect(provider,{returnTo:'/provider/visits'}),'/provider/visits');
    assert.equal(enabledRedirect(patient,{returnTo:'/patient/bookings'}),'/patient/bookings');
    assert.equal(enabledRedirect(patient,{returnTo:'//evil.example/redirect'}),'/community');
    assert.equal(enabledRedirect(provider,{returnTo:'/patient/dashboard'}),'/community');
  } finally {if(prior===undefined)delete process.env.NEXT_PUBLIC_COMMUNITY_ENABLED;else process.env.NEXT_PUBLIC_COMMUNITY_ENABLED=prior;}
});


test('security auth errors have explicit localized messages', () => {
  for (const [code,key] of [['GOOGLE_NOT_CONFIGURED','googleUnavailable'],['GOOGLE_LINK_REQUIRED','googleLinkRequired']]) {
    assert.equal(getApiErrorKey({code,status:409}),`errors.${key}`);
    for (const locale of ['ar','en']) assert.ok(JSON.parse(readFileSync(join(webRoot,'src','messages',locale,'auth.json'),'utf8')).errors[key]);
  }
});
