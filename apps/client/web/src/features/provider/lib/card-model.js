import { PUBLIC_PROVIDERS_BASE } from '../constants/routes';
import { initials } from './format';
import { publicProfilePath } from './slug';

/** "TG-4F4444": short, stable card number derived from the profile id (no extra field needed). */
export function cardNumber(id) {
  return id ? `TG-${String(id).slice(-6).toUpperCase()}` : 'TG-——————';
}

/**
 * View model for the provider card, from the private profile (dashboard) or the public profile (public page).
 * licenseLast4 is only passed in the private view; the public card never shows license data.
 */
export function toCardModel({ provider, licenseNumber = null }) {
  if (!provider) return null;
  const digits = licenseNumber ? String(licenseNumber).replace(/[^\dA-Za-z]/g, '') : '';

  return {
    id: provider.id,
    name: provider.fullName ?? '',
    initials: initials(provider.fullName),
    professionKey: provider.profession?.key ?? 'other',
    photoUrl: provider.photoUrl ?? null,
    verified: Boolean(provider.isApproved),
    ratingAvg: provider.ratingAvg ?? 0,
    ratingCount: provider.ratingCount ?? 0,
    years: provider.yearsOfExperience ?? 0,
    areas: provider.serviceArea ?? [],
    memberSince: provider.createdAt ?? null,
    cardNumber: cardNumber(provider.id),
    publicPath: provider.id ? publicProfilePath(provider) : null,
    // Short id URL for the QR (fewer modules = easier to scan); the page redirects it to the named slug.
    qrPath: provider.id ? `${PUBLIC_PROVIDERS_BASE}/${provider.id}` : null,
    licenseLast4: digits ? digits.slice(-4) : null,
  };
}
