import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(`../src/${p}`,import.meta.url),'utf8');
test('privacy action is role scoped, requires a second click, and uses the authenticated API wrapper',()=>{
 const card=read('features/patient-profile/components/AdvisoryPrivacyCard.jsx');
 assert.match(card,/\/provider-applications\/identity\/ai\/withdraw/);
 assert.match(card,/\/patient\/verification\/ai\/withdraw/);
 assert.match(card,/setConfirm\(true\)/);assert.match(card,/method: 'POST'/);
 assert.match(card,/disabled=\{busy\}/);
 assert.match(read('features/patient-profile/pages/PatientVerificationPage.jsx'),/<AdvisoryPrivacyCard role="patient"/);
 assert.match(read('features/provider/components/setup/SetupOverview.jsx'),/<AdvisoryPrivacyCard role="provider"/);
});
test('privacy translations use identical keys in English and Arabic',()=>{
 const messages=['en','ar'].map(locale=>JSON.parse(read(`messages/${locale}/patient.json`)).verification.aiPrivacy);
 assert.deepEqual(Object.keys(messages[0]).sort(),Object.keys(messages[1]).sort());
 assert.ok(messages.every(m=>Object.values(m).every(s=>typeof s==='string'&&s.trim())));
});
