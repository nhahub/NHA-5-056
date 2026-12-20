// Feature 13 (web): the profile form rules, the ranked-list filters and the photo links. The same rules run on the
// Client API; these keep the page from sending what the API would refuse and show the reason next to the field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARE_NEED_CODES, MOBILITY_LEVELS, NONE_LISTS, LIST_LIMIT, PHOTO_MAX_BYTES, ITEM_SECTION,
  ageOn, normalizeMobile, checkPersonal, checkAddress, checkEmergency, personalBody, addressBody,
  medicalValues, addListItem, checkMedical, medicalBody, photoError, serverField,
} from '../src/features/patient-profile/lib/profile-form.mjs';
import { DEFAULT_RANKED_FILTERS, cleanRankedFilters, rankedQuery, activeFilterCount } from '../src/features/providers/lib/ranked-filters.mjs';
import { photoSrc, canOptimizePhoto } from '../src/features/provider/lib/photo.js';

const NOW = new Date('2026-12-07T12:00:00Z');

test('the care vocabulary matches the Client API (src/config/patientCare.js)', () => {
  assert.deepEqual([...CARE_NEED_CODES], ['wound_care', 'injections_iv', 'vital_signs', 'elderly_care', 'post_surgery', 'catheter_tubes', 'chronic_followup', 'physiotherapy', 'neuro_rehab', 'mobility_support', 'medication_management', 'mother_baby']);
  assert.deepEqual([...MOBILITY_LEVELS], ['independent', 'needs_help', 'wheelchair', 'bedridden']);
  assert.deepEqual([...NONE_LISTS], ['allergies', 'medications', 'chronicDiseases', 'surgeries']);
  // every completion item the API can name has a section to jump to
  for (const key of ['photo', 'fullName', 'dateOfBirth', 'gender', 'contact', 'preferredLanguage', 'governorate', 'area', 'address', 'emergencyContact', 'careNeeds', 'medicalBackground']) {
    assert.match(ITEM_SECTION[key], /^profile-/, key);
  }
});

test('personal details: name length, age 16 to 120, nothing checked when identity locks them', () => {
  assert.equal(ageOn('2010-12-08', NOW), 15);
  assert.equal(ageOn('2010-12-07', NOW), 16);
  assert.deepEqual(checkPersonal({ fullName: ' ', dateOfBirth: '' }, { now: NOW }), { fullName: 'required' });
  assert.deepEqual(checkPersonal({ fullName: 'A', dateOfBirth: '2012-01-01' }, { now: NOW }), { fullName: 'tooShort', dateOfBirth: 'underAge' });
  assert.deepEqual(checkPersonal({ fullName: 'Mona Adel', dateOfBirth: '2999-01-01' }, { now: NOW }), { dateOfBirth: 'invalidDate' });
  assert.deepEqual(checkPersonal({ fullName: '', dateOfBirth: '2020-01-01' }, { locked: true, now: NOW }), {});
  // only what changed is sent, and never the locked fields
  const initial = { fullName: 'Mona Adel', dateOfBirth: '1980-05-01', gender: 'female', preferredLanguage: '' };
  assert.deepEqual(personalBody({ ...initial, preferredLanguage: 'ar' }, initial), { preferredLanguage: 'ar' });
  assert.deepEqual(personalBody({ ...initial, fullName: 'Other', dateOfBirth: '1990-01-01' }, initial, { locked: true }), {});
});

test('address: governorate and area are needed; parts are trimmed and sent together', () => {
  const values = { governorate: '', area: ' ', street: '', building: '', floor: '', apartment: '', landmark: 'x'.repeat(161) };
  assert.deepEqual(checkAddress(values), { governorate: 'required', area: 'required', landmark: 'tooLong' });
  assert.deepEqual(addressBody({ governorate: 'Alexandria', area: ' Smouha ', street: '14 Fawzy Moaz ' }).location, { governorate: 'Alexandria', area: 'Smouha', street: '14 Fawzy Moaz' });
});

test('emergency contact: both name and number, an Egyptian mobile, never the patient\'s own number', () => {
  assert.equal(normalizeMobile('٠١٠١٢٣٤٥٦٧٨'), '+201012345678');
  assert.equal(normalizeMobile('+20 101 234 5678'), '+201012345678');
  assert.equal(normalizeMobile('01312345678'), null);
  const empty = { name: '', relation: '', phone: '' };
  assert.deepEqual(checkEmergency(empty), {}); // clearing the contact is allowed
  assert.deepEqual(checkEmergency({ ...empty, name: 'Ali' }), { phone: 'pairRequired' });
  assert.deepEqual(checkEmergency({ ...empty, phone: '01112223334' }), { name: 'pairRequired' });
  assert.deepEqual(checkEmergency({ name: 'Ali', relation: '', phone: '0111' }), { phone: 'invalidPhone' });
  assert.deepEqual(checkEmergency({ name: 'Ali', relation: '', phone: '01012345678' }, { ownPhone: '+201012345678' }), { phone: 'ownPhone' });
  assert.deepEqual(checkEmergency({ name: 'Ali Adel', relation: 'son', phone: '01112223334' }, { ownPhone: '+201012345678' }), {});
});

test('medical lists: trimmed, no duplicates in any case, 80 characters and 20 items at most', () => {
  assert.deepEqual(addListItem(['Penicillin'], '  penicillin '), [['Penicillin'], 'duplicate']);
  assert.deepEqual(addListItem([], 'x'.repeat(81)), [[], 'itemTooLong']);
  assert.deepEqual(addListItem(Array.from({ length: LIST_LIMIT }, (_, i) => `item ${i}`), 'one more')[1], 'listFull');
  assert.deepEqual(addListItem(['Penicillin'], '  Latex   gloves '), [['Penicillin', 'Latex gloves'], null]);
  assert.deepEqual(addListItem(['Penicillin'], '   '), [['Penicillin'], null]);
});

test('medical section: "none" and written items conflict; the body clears ticked lists and keeps the share choice', () => {
  const values = medicalValues({ careNeeds: ['wound_care'], allergies: ['Penicillin'], none: { allergies: true }, shareWithProviders: false, mobility: { level: 'wheelchair', notes: ' 3rd floor ' } });
  assert.deepEqual(checkMedical(values), { allergies: 'noneConflict' });
  assert.deepEqual(checkMedical({ ...values, none: { ...values.none, allergies: false }, careNeeds: CARE_NEED_CODES.slice(0, 9) }), { careNeeds: 'tooManyNeeds' });
  const body = medicalBody(values);
  assert.deepEqual(body.allergies, []);
  assert.deepEqual(body.mobility, { level: 'wheelchair', notes: '3rd floor' });
  assert.equal(body.shareWithProviders, false);
  assert.equal(medicalValues({}).shareWithProviders, true); // on by default, like the API
});

test('photo: JPEG, PNG or WebP up to 5 MB; server field names map to form fields', () => {
  assert.equal(photoError({ type: 'image/gif', size: 10 }), 'photoType');
  assert.equal(photoError({ type: 'image/webp', size: PHOTO_MAX_BYTES + 1 }), 'photoSize');
  assert.equal(photoError({ type: 'image/jpeg', size: 200_000 }), null);
  assert.equal(serverField('emergencyContact.phone'), 'phone');
  assert.equal(serverField('location.area'), 'area');
  assert.equal(serverField(undefined), null);
});

test('patient photos go through the signed-in proxy and are never sent to the image optimizer', () => {
  const id = '0123456789abcdef01234567';
  assert.equal(photoSrc(`http://localhost:5000/api/profiles/patient-photo/${id}?v=3`), `/api/v1/profiles/patient-photo/${id}?v=3`);
  assert.equal(photoSrc(`/profiles/patient-photo/${id}`), `/api/v1/profiles/patient-photo/${id}`);
  assert.equal(canOptimizePhoto(photoSrc(`/api/profiles/patient-photo/${id}`)), false);
  assert.equal(photoSrc(`/api/profiles/patient-photo/not-an-id`), null);
});

test('ranked filters: unknown values fall back, empty ones are left out of the query', () => {
  assert.deepEqual(cleanRankedFilters({ sort: 'cheapest', minRating: '5', minExperience: '7', providerTypeId: 'x', available: 'true', governorate: 'alexandria' }), {
    ...DEFAULT_RANKED_FILTERS, governorate: 'alexandria', available: true,
  });
  assert.deepEqual(rankedQuery({ sort: 'nearest', minRating: '4.5' }, { q: 'sara', page: 2 }), {
    sort: 'nearest', governorate: undefined, providerTypeId: undefined, minRating: '4.5', minExperience: undefined, available: undefined, q: 'sara', page: 2,
  });
  assert.equal(activeFilterCount(DEFAULT_RANKED_FILTERS), 0);
  assert.equal(activeFilterCount({ sort: 'rating', governorate: 'cairo', available: true, minExperience: '5' }), 3);
});
