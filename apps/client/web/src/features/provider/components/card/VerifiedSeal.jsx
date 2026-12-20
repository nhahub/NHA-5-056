import { Clock3, ShieldCheck } from 'lucide-react';

/** "موثّق" once the admin approved the provider, "قيد التفعيل" before that. */
export function VerifiedSeal({ verified, label }) {
  const Icon = verified ? ShieldCheck : Clock3;
  return (
    <span className="pb-seal" data-verified={verified || undefined}>
      <Icon aria-hidden="true" className="pb-seal-icon" strokeWidth={2} />
      <span className="pb-seal-text">{label}</span>
    </span>
  );
}
