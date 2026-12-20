import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PATIENT_ROUTES } from '../src/features/patient/constants/routes.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const routePath = 'src/app/[locale]/(patient)/patient/requests/new/page.js';
const picker = read('src/features/service-requests/components/NewPatientRequestView.jsx');
const sheet = read('src/features/service-requests/components/RequestSheet.jsx');

test('Add Request targets a real static page, not the dynamic request ID page', () => {
  assert.equal(PATIENT_ROUTES.newRequest, '/patient/requests/new');
  assert.match(read('src/features/patient/components/dashboard/DashboardHeader.jsx'), /href=\{PATIENT_ROUTES\.newRequest\}/);
  assert.ok(existsSync(new URL(`../${routePath}`, import.meta.url)));
  assert.match(read(routePath), /return <NewPatientRequestView \/>/);
  assert.match(read(routePath), /setRequestLocale\(locale\)/);
  assert.match(read(routePath), /index: false/);
});

test('static request page is under the existing protected patient workspace', () => {
  const layout = read('src/app/[locale]/(patient)/patient/layout.js');
  assert.match(layout, /getServerSession\(\)/);
  assert.match(layout, /if \(!user\)/);
  assert.match(layout, /user\.role !== ROLES\.PATIENT/);
});

test('service chooser uses bounded public catalog search with the established form', () => {
  assert.match(picker, /const PAGE_SIZE = 12/);
  assert.match(picker, /usePublicServices\(\{ q: search \|\| undefined, page, limit: PAGE_SIZE \}\)/);
  assert.match(picker, /setPage\(1\);\s*setSearch\(input\.trim\(\)\)/);
  assert.match(picker, /onClick=\{\(\) => setSelected\(service\)\}/);
  assert.match(picker, /<RequestSheet key=\{selected\.id\} open=\{true\}/);
  assert.match(picker, /service=\{selected\}/);
  assert.match(picker, /if \(!open\) setSelected\(null\)/);
  assert.match(picker, /query\.isPending/);
  assert.match(picker, /query\.isError/);
  assert.match(picker, /query\.refetch\(\)/);
});

test('existing form enforces patient identity/profile eligibility and uses the real request endpoint', () => {
  assert.match(sheet, /role === ROLES\.PATIENT/);
  assert.match(sheet, /!profileQuery\.data\.bookingEligible/);
  assert.match(sheet, /catalogId: service\.id/);
  assert.match(sheet, /await createPublic\.mutateAsync\(payload\)/);
  assert.match(sheet, /PATIENT_ROUTES\.requests\}\/\$\{created\}/);
  const api = read('src/features/service-requests/services/requests-api.js');
  assert.match(api, /apiRequest\('\/requests', \{ method: 'POST', body: payload \}\)/);
});

test('request creation invalidates existing request and patient dashboard queries', () => {
  const hooks = read('src/features/service-requests/hooks/usePatientRequests.js');
  const body = hooks.split('export function useCreatePublicRequest()')[1].split('export function useCreateDirectRequest()')[0];
  assert.match(body, /invalidateQueries\(\{ queryKey: patientRequestKeys\.all/);
  assert.match(body, /invalidateQueries\(\{ queryKey: \['patient'\]/);
});

for (const locale of ['ar', 'en']) {
  test(`${locale}: new-request copy is complete and parameter parity is preserved`, () => {
    const bundle = JSON.parse(read(`src/messages/${locale}/patient.json`));
    for (const key of ['title','subtitle','chooseService','search','selectService','selectServiceLabel','page','firstPage']) {
      assert.equal(typeof bundle.newRequest[key], 'string');
      assert.ok(bundle.newRequest[key].trim());
    }
    assert.match(bundle.newRequest.selectServiceLabel, /\{service\}/);
    assert.match(bundle.newRequest.page, /\{page\}/);
    assert.match(bundle.newRequest.page, /\{total\}/);
  });
}
