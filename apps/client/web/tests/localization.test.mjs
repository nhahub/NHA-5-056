import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { deliveryTypeKey } from '../src/features/provider/lib/delivery-type.mjs';
import { pickMessages } from '../src/i18n/pick-messages.js';
import { CARE_NEED_CODES, MOBILITY_LEVELS, MEDICAL_LISTS, NONE_LISTS } from '../src/features/patient-profile/lib/profile-form.mjs';

const locales = ['ar', 'en'];
const namespaces = ['common', 'auth', 'patient', 'provider', 'public'];
const bundles = Object.fromEntries(locales.map(locale => [locale, Object.fromEntries(namespaces.map(ns => [ns, JSON.parse(readFileSync(new URL(`../src/messages/${locale}/${ns}.json`, import.meta.url), 'utf8'))]))]));
const get = (obj, key) => key.split('.').reduce((v, k) => v?.[k], obj);
const keys = (locale, names) => names.forEach(name => assert.equal(typeof get(bundles[locale], name), 'string', `${locale}: ${name}`));
const expand = (prefix, values, suffixes = ['']) => values.flatMap(v => suffixes.map(s => `${prefix}.${v}${s ? `.${s}` : ''}`));
const booking = ['pending_provider','confirmed','upcoming','provider_on_the_way','arrived','in_progress','completed','provider_rejected','cancelled'];
const requests = ['open','assigned','cancelled','expired','declined'];
const offers = ['sent','accepted','rejected','withdrawn','locked','closed'];
const applications = ['draft','new','submitted','under_review','action_required','resubmitted_pending_review','requirements_incomplete','assessment_pending','assessment_scheduled','assessment_in_progress','passed','failed','approved','rejected','revoked','requested','in_assessment','not_requested'];
const exams = ['scheduled','confirmed','completed','cancelled','rescheduled','absent'];
const results = ['pending','passed','failed','absent'];
const docs = ['missing','pending','pending_review','accepted','approved','rejected','replacement_required','resubmitted_pending_review'];
const setup = ['profile','areas','schedule','documents','submit'];

for (const locale of locales) {
  test(`${locale}: correct catalog delivery keys and existing aliases`, () => {
    for (const [input, expected] of [['home_visit','home'],['home','home'],['clinic','clinic'],['clinic_visit','clinic'],['online','online'],['teleconsultation','online'],[undefined,'home']]) {
      assert.equal(deliveryTypeKey(input), expected);
      keys(locale, [`patient.catalog.delivery.${expected}`, `provider.catalog.delivery.${expected}`]);
    }
    keys(locale, ['patient.catalog.delivery.home_visit','patient.profile.body','patient.profile.title','patient.profile.actions.backToProfile']);
    assert.equal(get(bundles[locale],'patient.profile.actions.backToProfile'),get(bundles[locale],'patient.verification.actions.backToProfile'));
  });
  test(`${locale}: scope selection and nested provider namespaces`, () => {
    for (const scope of [['common'],['common','auth'],['common','patient'],['common','provider'],['common','public','patient','provider']]) {
      const selected = pickMessages(bundles[locale], scope);
      assert.deepEqual(Object.keys(selected), scope);
      if (scope.includes('patient')) assert.equal(typeof get(selected,'patient.nav.skip'),'string');
      if (scope.includes('provider')) assert.equal(typeof get(selected,'provider.applications.title'),'string');
      assert.equal(typeof get(selected,'common.booking.status.confirmed'),'string');
    }
    assert.throws(() => pickMessages(bundles[locale], ['missingNamespace']), /Missing locale message namespace/);
  });
  test(`${locale}: finite backend status contracts and navigation`, () => {
    keys(locale, [
      ...expand('common.booking.status', [...booking,...requests,...offers]),
      ...expand('patient.requests.status', requests),
      ...expand('provider.requestStatus', [...booking,'pending','accepted','rejected','expired']),
      ...expand('provider.visits.steps',['confirmed','provider_on_the_way','arrived','in_progress','completed']),
      ...expand('provider.applications.status',applications),
      ...expand('provider.applications.assessment',['none','online','practical']),
      ...expand('provider.applications.assessmentStatus',['pending','assigned','scheduled','in_progress','completed','passed','failed','cancelled','confirmed','rescheduled','absent']),
      ...expand('provider.catalog.documentState',docs),
      ...expand('provider.practical.status',exams), ...expand('provider.practical.result',results),
      ...expand('provider.assessments.status',exams), ...expand('provider.assessments.result',results),
      ...expand('patient.verification.status',['none','pending','verified','rejected'],['title','description']),
      ...expand('patient.verification.history.status',['pending','verified','rejected']),
      ...expand('patient.profile.fields',['fullName','dateOfBirth','gender','preferredLanguage','phone','email','governorate','area','street','building','floor','apartment','landmark','emergencyName','emergencyRelation','emergencyPhone']),
      // the profile completion items and the medical vocabulary the API sends back
      ...expand('patient.profile.items',['photo','fullName','dateOfBirth','gender','contact','preferredLanguage','governorate','area','address','emergencyContact','careNeeds','medicalBackground']),
      ...expand('common.care.needs',CARE_NEED_CODES),
      ...expand('common.care.mobility',MOBILITY_LEVELS),
      ...expand('patient.profile.medical',MEDICAL_LISTS,['label','hint','placeholder']),
      ...expand('patient.profile.medical.none',NONE_LISTS),
      ...expand('patient.profile.header.identity',['none','pending','verified','rejected']),
      // match labels and reason codes from the matching service
      ...expand('patient.match.labels',['best_match','closest','near_you','relevant_specialty','highly_rated','available_for_service']),
      ...expand('patient.match.reasons',['covers_governorate','serves_area','distance','specialty_fits','offers_relevant_services','experience','accepting_requests','rating','matches_need','mentions_condition','available_in_governorate','providers_nearby','providers_available','featured']),
      ...expand('patient.welcome.actions',['browseServices','findProviders','myRequests','myBookings','myMessages','myReviews']),
      ...expand('patient.nav.items',['dashboard','requests','bookings','notifications','profile']),
      ...expand('patient.nav',['home','book','requests','skip']),
      ...expand('provider.nav.items',['home','setup','requests','visits','services','profile','availability','documents']),
      ...expand('patient.overview',['openRequests','newOffers','upcomingVisits','unreadMessages'],['title']),
      ...expand('provider.setup.steps',setup,['title','short','description','heading','subtitle']),
      ...expand('provider.setup.steps.status',['done','partial','todo','action']),
      ...expand('provider.meta',['home','setup','requests','visits','visit','services','profile','documents','availability','applications','application','assessments','schedule']),
      ...expand('provider.banner',['start','incomplete','ready','in_review','interview','interview_passed','needs_action','rejected','add_service','service_in_progress'],['title','body','cta']),
      ...expand('provider.services.state',['archived','rejected','suspended','inReview','live','hidden','draft']),
      ...expand('provider.home.hero.greeting',['hello','morning','evening']),
      ...expand('provider.profile.links',['documents','availability'],['title','body']),
      ...expand('provider.visits.tabs',['today','upcoming','past']),
      ...expand('provider.visits.empty',['today','upcoming','past'],['title','body']),
      ...expand('provider.requests.decline.reasons',['busy','far','notSuitable','other']),
      ...expand('provider.visits.cancelSheet.reasons',['busy','far','notSuitable','other']),
      ...expand('provider.visits',['travelToast','arrivedToast','startedToast','completedToast','cancelledToast']),
    ]);
  });
}
