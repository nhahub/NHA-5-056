import { BrandLogo } from '@/components/layout/BrandLogo';
import { BadgePhoto } from './BadgePhoto';
import { VerifiedSeal } from './VerifiedSeal';

/** Front of the badge: slot, brand, photo, name, profession, verification and the card number. */
export function BadgeFront({ model, labels, photoSizes, priority }) {
  return (
    <div className="pb-content">
      <span className="pb-art" aria-hidden="true">
        <span className="pb-art-arch" />
        <span className="pb-art-circle" />
      </span>
      <span className="pb-slot" aria-hidden="true" />
      <span className="pb-brand">
        <BrandLogo onDark className="pb-brand-mark" />
      </span>
      <BadgePhoto photoUrl={model.photoUrl} initials={model.initials} sizes={photoSizes} priority={priority} />
      <span className="pb-name">{model.name}</span>
      <span className="pb-profession">{labels.profession}</span>
      <VerifiedSeal verified={model.verified} label={labels.verified} />
      <span className="pb-band">
        <span className="pb-band-label">{labels.role}</span>
        <span className="pb-number" dir="ltr">
          {model.cardNumber}
        </span>
      </span>
    </div>
  );
}
