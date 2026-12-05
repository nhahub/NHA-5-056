/**
 * Turns Client API responses into the shapes the UI uses. Tolerant on purpose (populated or raw ids,
 * `data.items` or `data`), so small backend differences do not break screens. Adapt here, not in components.
 */
export function unwrap(json) {
  return json?.data ?? json ?? null;
}

const isObject = (value) => Boolean(value) && typeof value === 'object';
const idOf = (value) => (isObject(value) ? (value._id ?? value.id ?? null) : (value ?? null));

function listFrom(data, ...keys) {
  if (Array.isArray(data)) return data;
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key];
  return [];
}

/**
 * Adapts a single patient request from the API.
 * The /requests list returns: id, type, status, service { nameAr, nameEn, imageUrl },
 * targetProvider, budget, preferredAt, governorate, offersCount, bookingId, createdAt, expiresAt.
 * The /requests/:id detail additionally returns: description, notes, address, offers[], conversationId.
 * We preserve every field the API sends so the dashboard and the requests list both work correctly.
 */
export function adaptRequest(raw) {
  if (!raw) return null;

  // service: may be populated object or null
  const service = isObject(raw?.service) ? raw.service : null;
  // targetProvider: may be populated object or null
  const targetProvider = isObject(raw?.targetProvider) ? raw.targetProvider : null;

  return {
    id: idOf(raw),
    type: raw?.type ?? 'public',
    status: raw?.status ?? '',
    offersCount: Number(raw?.offersCount ?? 0) || 0,
    availableOffersCount: raw?.availableOffersCount == null ? null : Number(raw.availableOffersCount),
    createdAt: raw?.createdAt ?? null,
    expiresAt: raw?.expiresAt ?? null,
    preferredAt: raw?.preferredAt ?? null,
    budget: raw?.budget ?? null,
    governorate: raw?.governorate ?? raw?.address?.governorate ?? null,
    service: service
      ? {
          id: idOf(service),
          nameAr: service.nameAr ?? '',
          nameEn: service.nameEn ?? '',
          imageUrl: service.imageUrl ?? null,
        }
      : null,
    targetProvider: targetProvider
      ? {
          id: idOf(targetProvider),
          fullName: targetProvider.fullName ?? '',
          photoUrl: targetProvider.photoUrl ?? null,
        }
      : null,
    bookingId: raw?.bookingId ?? null,
    providerResponse: raw?.providerResponse ?? null,
  };
}

export const adaptRequests = (json) => {
  const data = unwrap(json);
  return listFrom(data, 'requests', 'items').map(adaptRequest).filter(Boolean);
};

/**
 * Adapts a single booking from the API.
 * v3 bookings (created from an offer) have: catalogId (ObjectId), no serviceId.
 * Legacy bookings (direct service booking) have: serviceId (populated object).
 * The API populates providerId as a provider object on /bookings.
 * We read both shapes so both old and new bookings display correctly.
 */
export function adaptBooking(raw) {
  if (!raw) return null;

  // Provider: populated object or null
  const provider = isObject(raw?.providerId)
    ? raw.providerId
    : isObject(raw?.provider)
      ? raw.provider
      : null;

  // Service title: v3 bookings have catalogId (not populated here), legacy have serviceId (populated).
  // The /bookings endpoint populates serviceId for legacy bookings.
  const legacyService = isObject(raw?.serviceId) ? raw.serviceId : null;

  // catalogId: may be a string id or null — the title comes from the catalog populated on the request,
  // but the bookings list does not populate it. Store the id so a future detail page can fetch it.
  const catalogId = raw?.catalogId ? String(raw.catalogId._id ?? raw.catalogId) : null;

  return {
    id: idOf(raw),
    status: raw?.status ?? '',
    scheduledAt: raw?.scheduledAt ?? null,
    completedAt: raw?.completedAt ?? null,
    cancelledAt: raw?.cancelledAt ?? null,
    durationMinutes: raw?.durationMinutes ?? null,
    price: raw?.priceSnapshot ?? raw?.price ?? legacyService?.price ?? null,
    currency: raw?.currencySnapshot ?? raw?.currency ?? 'EGP',
    source: raw?.source ?? null,
    bookingType: raw?.bookingType ?? null,
    requestId: raw?.requestId ?? null,
    catalogId,
    provider: provider
      ? {
          id: idOf(provider),
          fullName: provider.fullName ?? '',
          photoUrl: provider.photoUrl ?? null,
          yearsOfExperience: provider.yearsOfExperience ?? null,
          ratingAvg: provider.ratingAvg ?? null,
        }
      : null,
    // For legacy bookings the service title is available directly
    service: legacyService
      ? {
          id: idOf(legacyService),
          title: legacyService.title ?? '',
          nameAr: legacyService.nameAr ?? legacyService.title ?? '',
          nameEn: legacyService.nameEn ?? legacyService.title ?? '',
        }
      : // v3 bookings: catalogId is set but not populated on the list; title resolved later via locale
        catalogId
        ? { id: catalogId, title: '', nameAr: raw.catalogId?.nameAr ?? '', nameEn: raw.catalogId?.nameEn ?? '' }
        : null,
    ratingId: raw?.ratingId ?? null,
    timeProposalId: raw?.timeProposalId ?? null,
    patientNotes: raw?.patientNotes ?? null,
    address: raw?.address ?? null,
    cancellationReason: raw?.cancellationReason ?? null,
    rejectionReason: raw?.rejectionReason ?? null,
    paymentStatus: raw?.paymentStatus ?? null,
  };
}

export const adaptBookings = (json) => {
  const data = unwrap(json);
  return listFrom(data, 'bookings', 'items').map(adaptBooking).filter(Boolean);
};

export function adaptNotification(raw) {
  if (!raw) return null;
  return {
    id: idOf(raw),
    type: raw?.type ?? '',
    title: raw?.title ?? '',
    body: raw?.body ?? '',
    titleEn: raw?.titleEn ?? null,
    bodyEn: raw?.bodyEn ?? null,
    referenceType: raw?.referenceType ?? null,
    referenceId: raw?.referenceId ?? null,
    isRead: Boolean(raw?.isRead),
    readAt: raw?.readAt ?? null,
    createdAt: raw?.createdAt ?? null,
  };
}

/** { items, unreadCount }: unreadCount sits next to `data` in the API response. */
export function adaptNotifications(json) {
  return {
    items: listFrom(unwrap(json), 'items', 'notifications').map(adaptNotification).filter(Boolean),
    unreadCount: Number(json?.unreadCount ?? 0) || 0,
  };
}

/**
 * Adapts a catalog service for the HeroBanner featured services list.
 * The catalog API returns localized fields: nameAr, nameEn, shortDescriptionAr, shortDescriptionEn,
 * imageUrl, pricing.minPrice, pricing.currency. We preserve both languages so the caller can pick.
 */
export function adaptService(raw) {
  if (!raw) return null;
  const minPrice = raw?.minPrice ?? raw?.pricing?.minPrice ?? raw?.price ?? null;
  const currency = raw?.currency ?? raw?.pricing?.currency ?? 'EGP';
  return {
    id: idOf(raw),
    nameAr: raw?.nameAr ?? '',
    nameEn: raw?.nameEn ?? raw?.name ?? '',
    // legacy title field kept for backward compat
    title: raw?.nameEn ?? raw?.nameAr ?? raw?.title ?? '',
    shortDescriptionAr: raw?.shortDescriptionAr ?? null,
    shortDescriptionEn: raw?.shortDescriptionEn ?? null,
    imageUrl: raw?.imageUrl ?? null,
    minPrice,
    price: minPrice,
    currency,
    ratingAvg: raw?.ratingAvg ?? null,
    estimatedDurationMinutes: raw?.estimatedDurationMinutes ?? raw?.pricing?.estimatedDurationMinutes ?? null,
  };
}

export const adaptServices = (json) => {
  const data = unwrap(json);
  return listFrom(data, 'services', 'items').map(adaptService).filter(Boolean);
};

/**
 * The unread-messages count from /chat/unread-count.
 * Backend returns: { success: true, data: { unread: N } }
 */
export function adaptUnreadMessages(json) {
  const data = unwrap(json);
  // /chat/unread-count returns { data: { unread: N } }
  const count = Number(data?.unread ?? data?.unreadCount ?? data?.count ?? json?.unread ?? 0);
  return Number.isFinite(count) ? count : 0;
}
