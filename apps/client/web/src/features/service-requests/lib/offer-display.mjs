export function offerMoney(value, currency, locale) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'EGP' }).format(value); }
  catch { return `${new Intl.NumberFormat(locale).format(value)} ${currency || ''}`.trim(); }
}

export function canSelectOffer(request, offer, now = Date.now()) {
  return Boolean(request?.acceptingOffers && request.status === 'open' && !request.assignedOfferId && offer?.selectable === true && offer.status === 'sent' && new Date(offer.availableAt).getTime() > now);
}

export function selectedOffer(request, offers) {
  return request?.assignedOfferId ? offers.find(o => String(o.id) === String(request.assignedOfferId) && o.status === 'accepted') || null : null;
}

export function selectionErrorKey(error) {
  if (error?.status === 401 || error?.status === 403) return 'accessError';
  if (['OFFER_ALREADY_SELECTED','REQUEST_NOT_OPEN','CONCURRENT_MODIFICATION','OFFER_EXPIRED','INVALID_OFFER_STATUS','NOT_ELIGIBLE','SERVICE_NOT_AUTHORIZED','PROVIDER_NOT_APPROVED','OFFER_NOT_FOUND'].includes(error?.code)) return 'selectionChanged';
  if (error?.code === 'NETWORK_ERROR') return 'networkError';
  return 'operationError';
}
