import 'server-only';
import { cookies } from 'next/headers';
import { requestApi } from './client.js';
import { resolveApiConfig, sessionCookieName } from './config.mjs';
import { serializeSessionCookie, serverRequestOptions } from './server-options.mjs';

/** Forward only the actual Client session cookie, not unrelated site cookies. */
export async function getSessionCookieHeader() {
  const name = sessionCookieName(process.env);
  const cookie = (await cookies()).get(name);
  return serializeSessionCookie(name, cookie?.value);
}

export function serverApiRequest(path, options) {
  const { baseUrl } = resolveApiConfig(process.env);
  return requestApi(baseUrl, path, serverRequestOptions(options));
}
