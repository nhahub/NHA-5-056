import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('camera help and stale retry have bilingual copy; no gallery bypass added',()=>{
 for(const locale of ['ar','en']){
  const patient=JSON.parse(read(`../src/messages/${locale}/patient.json`)).verification.capture;
  const provider=JSON.parse(read(`../src/messages/${locale}/provider.json`)).identityCapture;
  for(const key of ['cameraHelp','contactSupport']){assert(patient[key]);assert(provider[key]);}
  assert(provider.staleRetry);
 }
 const source=read('../src/features/patient-profile/components/SecureSelfieField.jsx');assert(source.includes('href="/contact"'));assert(!source.includes('type="file"'));
});
