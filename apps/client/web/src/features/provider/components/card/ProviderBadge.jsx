import '../../styles/badge.css';
import { BadgeBack } from './BadgeBack';
import { BadgeFront } from './BadgeFront';
import { BadgeStage } from './BadgeStage';
import { Lanyard } from './Lanyard';

/** Photo `sizes` per place the badge appears (its width × the 46% photo). */
const PHOTO_SIZES = { hero: '80px', profile: '120px', public: '112px' };

/**
 * The provider's hanging ID badge ("الكارنيه"). Hook-free, so it renders on the server (public page)
 * and in client trees (dashboard); only BadgeStage ships motion code to the browser.
 *   variant  hero | profile | public
 *   href     makes the badge a link (hero → profile page); otherwise `flippable` lets it turn over.
 */
export function ProviderBadge({ model, labels, variant = 'profile', href, flippable = false, priority = false, className }) {
  if (!model) return null;
  return (
    <BadgeStage
      variant={variant}
      href={href}
      flippable={flippable}
      labels={labels}
      className={className}
      lanyard={<Lanyard />}
      front={<BadgeFront model={model} labels={labels} photoSizes={PHOTO_SIZES[variant]} priority={priority} />}
      back={flippable ? <BadgeBack model={model} labels={labels} /> : null}
    />
  );
}
