import { QrImage } from './QrImage';

/**
 * Back of the badge: QR to the public profile, the areas served and — on the provider's own copy only —
 * the last four characters of the license. Never the phone, the national ID or the full license number.
 */
export function BadgeBack({ model, labels }) {
  return (
    <div className="pb-content pb-content--back">
      <span className="pb-slot" aria-hidden="true" />
      <span className="pb-back-title">{labels.scan}</span>
      <span className="pb-sticker">
        <QrImage path={model.verified ? model.qrPath : null} alt={labels.qrAlt} />
        {model.verified ? null : <span className="pb-sticker-note">{labels.qrPending}</span>}
      </span>
      {labels.areas ? (
        <span className="pb-meta">
          <span className="pb-meta-label">{labels.serves}</span>
          <span>{labels.areas}</span>
        </span>
      ) : null}
      {labels.license ? <span className="pb-meta pb-meta--license">{labels.license}</span> : null}
      <span className="pb-band">
        <span className="pb-band-label">{labels.issued}</span>
        <span className="pb-number" dir="ltr">
          {model.cardNumber}
        </span>
      </span>
    </div>
  );
}
