import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photoSrc, absolutePhotoUrl } from '../src/features/provider/lib/photo.js';
const profile = '0123456789abcdef01234567';
test('canonical stored API URL uses the first-party proxy and preserves cache version', () => {
  assert.equal(photoSrc(`http://localhost:5000/api/profiles/photo/${profile}?v=2`), `/api/v1/profiles/photo/${profile}?v=2`);
  assert.equal(photoSrc(`/profiles/photo/${profile}`), `/api/v1/profiles/photo/${profile}`);
  assert.equal(photoSrc(`/api/v1/profiles/photo/${profile}`), `/api/v1/profiles/photo/${profile}`);
});
test('legacy uploads keep the dedicated path, external CDN remains external', () => {
  assert.equal(photoSrc('/uploads/avatar.webp'),'/uploads/avatar.webp');
  assert.equal(photoSrc('https://cdn.example.com/uploads/avatar.webp'),'https://cdn.example.com/uploads/avatar.webp');
});
test('rejects unknown relative URLs and unsafe schemes', () => {
  for(const url of [null,'','javascript:alert(1)','data:image/png;base64,xxx','//bad.example/a','/api/v1/auth/me']) assert.equal(photoSrc(url),null);
});
test('server photo URL resolves to configured API, not obsolete database host', () => {
  const previous=process.env.CLIENT_API_URL;
  process.env.CLIENT_API_URL='https://client.test/api';
  try { assert.equal(absolutePhotoUrl(`http://localhost:5000/api/profiles/photo/${profile}?v=1`),`https://client.test/api/profiles/photo/${profile}?v=1`); }
  finally { if(previous === undefined) delete process.env.CLIENT_API_URL; else process.env.CLIENT_API_URL=previous; }
});
