/** No retry for 4xx, malformed responses, cancelled requests or mutations. */
export function retryQuery(failureCount, error) {
  if (failureCount >= 1 || ['AbortError', 'TimeoutError'].includes(error?.name)) return false;
  return error?.code === 'NETWORK_ERROR' || [502, 503, 504].includes(error?.status);
}

export const queryDefaults = {
  queries: { staleTime: 30_000, retry: retryQuery, refetchOnWindowFocus: false },
  mutations: { retry: 0 },
};

const scopes = new WeakMap();
export function currentQueryScope(client) { return scopes.get(client); }
export async function resetSessionCache(client, scope) {
  await client.cancelQueries();
  client.clear();
  if (scope === undefined) scopes.delete(client);
  else scopes.set(client, scope);
}
