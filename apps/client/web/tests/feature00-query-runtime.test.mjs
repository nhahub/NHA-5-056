// Uses the real installed TanStack Query library, not a fake implementation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeQueryClient } from '../src/lib/query/client.js';
import { resetSessionCache } from '../src/lib/query/policy.mjs';
import { patientKeys } from '../src/features/patient/api/query-keys.js';
import { providerKeys } from '../src/features/provider/api/query-keys.js';

test('real QueryClient defaults, independent clients and stable factories', async () => {
  const a = makeQueryClient(), b = makeQueryClient();
  try {
    assert.equal(a.getDefaultOptions().mutations.retry, 0);
    assert.deepEqual(patientKeys.bookings(), patientKeys.bookings());
    assert.notDeepEqual(providerKeys.request('a'), providerKeys.request('b'));
    a.setQueryData(patientKeys.bookings(), ['private']); assert.equal(b.getQueryData(patientKeys.bookings()), undefined);
    await resetSessionCache(a, 'provider:other'); assert.equal(a.getQueryData(patientKeys.bookings()), undefined);
  } finally { a.clear(); b.clear(); }
});
test('real QueryClient deduplication, invalidation, cancellation, and non-retrying mutation', async () => {
  const client = makeQueryClient();
  try {
    let reads = 0;
    const query = { queryKey: patientKeys.bookings(), queryFn: async () => { reads++; return ['booking']; } };
    await Promise.all([client.fetchQuery(query), client.fetchQuery(query)]); assert.equal(reads, 1);
    await client.invalidateQueries({ queryKey: patientKeys.all, refetchType: 'none' });
    assert.equal(client.getQueryState(query.queryKey).isInvalidated, true);
    let attempts = 0;
    const mutation = client.getMutationCache().build(client, { mutationFn: async () => { attempts++; throw new Error('fail'); } });
    await assert.rejects(mutation.execute()); assert.equal(attempts, 1);
    let aborted = false;
    const inflight = client.fetchQuery({ queryKey: ['test','abort'], queryFn: ({ signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => { aborted = true; reject(signal.reason); }, { once: true })) });
    const observed = inflight.catch(() => {}); await resetSessionCache(client); await observed; assert.equal(aborted, true);
  } finally { client.clear(); }
});
