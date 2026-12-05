/**
 * Strap + swivel clip the badge hangs from. Pure markup (server-renderable); colors come from
 * the --lanyard-* tokens through badge.css, so the SVG only uses currentColor.
 */
export function Lanyard({ text = 'TABIBI GO' }) {
  const repeated = Array.from({ length: 6 }, () => text).join('  ·  ');
  return (
    <div className="pb-lanyard" aria-hidden="true">
      <div className="pb-strap">
        <span className="pb-strap-text">{repeated}</span>
      </div>
      <svg className="pb-clip" viewBox="0 0 40 62" focusable="false">
        <rect x="6" y="0" width="28" height="10" rx="3" fill="currentColor" />
        <rect x="9" y="3" width="22" height="4" rx="2" className="pb-clip-shade" />
        <rect x="17" y="9" width="6" height="8" rx="1.5" fill="currentColor" />
        <circle cx="20" cy="21" r="5" fill="currentColor" />
        <circle cx="20" cy="21" r="2" className="pb-clip-shade" />
        <path
          d="M20 26c-7.2 0-11 5.4-11 12.5S12.8 51 20 51s11-5.4 11-12.5c0-4.3-1.4-7.8-4-10"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <rect x="25" y="25" width="4" height="10" rx="2" transform="rotate(-28 27 30)" className="pb-clip-shade" />
        <path d="M20 49v13" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}
