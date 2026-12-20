// The browser determines whether camera APIs may be used. HTTP loopback is a
// secure context in supported browsers, but it cannot be reached by a phone.
export function isLoopbackHost(hostname = '') {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return host === 'localhost' || host.endsWith('.localhost') || /^127(?:\.\d{1,3}){3}$/.test(host) || host === '[::1]' || host === '::1' || host === '0.0.0.0' || host === '[::]';
}
export function patientCameraAvailability({ secureContext, mediaAvailable, protocol, hostname }) {
  return {
    sameDevice: Boolean(secureContext && mediaAvailable),
    qr: protocol === 'https:' && !isLoopbackHost(hostname),
  };
}
