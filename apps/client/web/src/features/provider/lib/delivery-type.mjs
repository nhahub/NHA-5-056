/** Keys shared by the patient and provider catalog namespaces. */
export function deliveryTypeKey(type) {
  if (type === 'clinic' || type === 'clinic_visit') return 'clinic';
  if (type === 'online' || type === 'teleconsultation') return 'online';
  // Preserve the existing catalog contract: home/home_visit and unspecified types use home.
  return 'home';
}
