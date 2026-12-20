// Two crossing ribbons that glide in opposite directions between sections: what Tabibi Go offers, at a glance.
// Pure CSS motion (paused on hover, off with reduced motion); the copies used for the loop are hidden from screen readers.

function Star() {
  return (
    <svg className="tg-marquee-star" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1.5 14.2 9.8 22.5 12 14.2 14.2 12 22.5 9.8 14.2 1.5 12 9.8 9.8Z" fill="currentColor" />
    </svg>
  );
}

function Track({ items, hidden }) {
  // Each track holds the list twice so it is always wider than the screen; two tracks side by side loop seamlessly.
  const doubled = [...items, ...items];
  return (
    <div className="tg-marquee-track" aria-hidden={hidden || undefined}>
      {doubled.map((item, index) => (
        <span key={index} className="tg-marquee-item" aria-hidden={index >= items.length || undefined}>
          <Star />
          <span dir="auto">{item}</span>
        </span>
      ))}
    </div>
  );
}

export function LandingMarquee({ label, primary, secondary }) {
  return (
    <section className="tg-marquee" aria-label={label}>
      <div className="tg-marquee-band tg-marquee-a">
        <Track items={primary} />
        <Track items={primary} hidden />
      </div>
      <div className="tg-marquee-band tg-marquee-b" aria-hidden="true">
        <Track items={secondary} hidden />
        <Track items={secondary} hidden />
      </div>
    </section>
  );
}
