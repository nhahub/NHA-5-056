export function serializeSessionCookie(name, value) {
  return value ? `${name}=${encodeURIComponent(value)}` : null;
}

export function serverRequestOptions({ cookieHeader, headers, next, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  if (cookieHeader) requestHeaders.set('cookie', cookieHeader);
  const authenticated = requestHeaders.has('cookie') || requestHeaders.has('authorization');
  return { ...options, headers: requestHeaders, credentials: 'omit', ...(authenticated ? { cache: 'no-store' } : { next }) };
}
