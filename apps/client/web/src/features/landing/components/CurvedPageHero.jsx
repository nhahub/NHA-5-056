'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

/**
 * CurvedPageHero — "echo portrait" hero.
 *
 * Props
 *  - copy      { kicker?, title, description?, cta?: {label, href}, tags?: string[] }
 *  - portrait  { subject: string, echo?: string }   -> enables the echo-portrait look
 *  - image     string                               -> classic full-bleed photo (used when `portrait` is not given)
 *  - position  tailwind object-position class       -> only for `image`
 *  - tags      string[]  (max 3, floating chips)    -> falls back to copy.tags
 *  - cta       { label, href }                      -> falls back to copy.cta
 *  - nav       { brand, logo?, links:[{label,href,active?}], cta?:{label,href}, menuLabel? } | false
 *  - curved    boolean (default true)               -> bottom wave that flattens on scroll
 *
 * Performance notes
 *  - Only transform / opacity are animated (compositor friendly). No animation library.
 *  - The blurred "echo" is a tiny pre-blurred image: zero runtime blur filters.
 *  - One rAF loop that sleeps when nothing changes and when the hero is off-screen.
 *  - prefers-reduced-motion: everything is rendered in its final state, no motion.
 */

const FLATTEN_DISTANCE_PX = 280;

// TODO: replace with the project's real routes / labels, or pass `nav` from the page.
const DEFAULT_NAV = {
  brand: 'Tabibi Go',
  links: [
    { label: 'Home', href: '/' },
    { label: 'Doctors', href: '/doctors' },
    { label: 'Services', href: '/services' },
    { label: 'About', href: '/about' },
  ],
  cta: { label: 'Book a visit', href: '/book' },
};

// Long-exposure echoes of the portrait.
// x = offset in % of the portrait width · o = opacity · s = scale · d = entrance delay
// kx = pointer parallax (px) · sw/sh = idle sway (px) · dur = sway duration (s)
const GHOSTS = [
  { x: -64, o: 0.3, s: 1.12, d: '0.62s', kx: 24, sw: 8, sh: 4, dur: 13 },
  { x: -32, o: 0.58, s: 1.03, d: '0.46s', kx: 14, sw: 6, sh: 3, dur: 10 },
  { x: 33, o: 0.54, s: 1.03, d: '0.52s', kx: 14, sw: 6, sh: 3, dur: 11 },
  { x: 65, o: 0.28, s: 1.12, d: '0.68s', kx: 24, sw: 8, sh: 4, dur: 14 },
];

// Pointer parallax depth for the floating chips.
const TAG_DEPTH = [
  { kx: 18, ky: 10, ks: -34 },
  { kx: 12, ky: 8, ks: -22 },
  { kx: 22, ky: 12, ks: -42 },
];

// Fine film grain (dithers the big dark gradient so it never bands).
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .085 0'/></filter><rect width='180' height='180' filter='url(#n)'/></svg>",
)}")`;

const CSS = `
.tgh{
  --tgh-nav:72px;--tgh-top:84px;--tgh-wave:8px;
  --tgh-h:max(700px,min(100svh,820px));
  --tgh-w:min(100vw,calc(var(--tgh-h) * .56));
  --tgh-ease:cubic-bezier(.16,1,.3,1);
  --tgh-spring:cubic-bezier(.34,1.56,.64,1);
  min-height:var(--tgh-h);
}
@media (min-width:640px){.tgh{--tgh-nav:80px;--tgh-top:92px;--tgh-wave:10px;--tgh-h:max(760px,min(100svh,860px));--tgh-w:min(78vw,calc(var(--tgh-h) * .64))}}
@media (min-width:1024px){.tgh{--tgh-top:92px;--tgh-h:clamp(680px,100svh,940px);--tgh-w:calc(var(--tgh-h) * .57);--tgh-wave:clamp(8px,calc(var(--tgh-h) * .012),12px)}}
.tgh.tgh-flat{--tgh-wave:0px}
.tgh.tgh-classic{min-height:max(560px,min(84svh,700px))}
@media (min-width:1024px){.tgh.tgh-classic{min-height:max(640px,min(86svh,780px))}}

/* ---------- layers ---------- */
.tgh-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.tgh-bg{z-index:0;background:
  radial-gradient(62% 54% at 50% 30%,rgb(54 192 222 / .5),rgb(54 192 222 / 0) 72%),
  radial-gradient(44% 54% at 0% 0%,rgb(150 224 242 / .42),rgb(150 224 242 / 0) 70%),
  radial-gradient(46% 62% at 100% 30%,rgb(22 152 192 / .5),rgb(22 152 192 / 0) 72%),
  linear-gradient(180deg,#0e7596 0%,#0a5876 34%,#08435b 62%,#05293a 84%,#041d29 100%)}
.tgh-stage{z-index:1}
.tgh-scrim{z-index:2;background:
  ${GRAIN},
  linear-gradient(180deg,rgb(4 30 42 / 0) 0%,rgb(4 30 42 / 0) 36%,rgb(4 30 42 / .6) 56%,rgb(3 24 34 / .93) 76%,rgb(3 22 31 / 1) 100%),
  radial-gradient(125% 85% at 50% 40%,rgb(3 24 34 / 0) 55%,rgb(3 24 34 / .5) 100%);
  background-size:180px 180px,auto,auto}
.tgh-scrim-photo{z-index:2;background:
  ${GRAIN},
  linear-gradient(180deg,rgb(4 30 42 / .55) 0%,rgb(4 30 42 / .34) 38%,rgb(3 22 31 / .9) 100%),
  radial-gradient(80% 70% at 50% 62%,rgb(3 24 34 / .5),rgb(3 24 34 / 0) 80%);
  background-size:180px 180px,auto,auto}
.tgh-tags{z-index:3}

/* classic photo mode */
.tgh-photo{position:absolute;inset:-4% 0;will-change:transform;animation:tgh-photo-in 2.2s var(--tgh-ease) backwards}
@keyframes tgh-photo-in{from{scale:1.1;opacity:0}}

/* ---------- portrait + echoes ---------- */
.tgh-box{position:absolute;top:var(--tgh-top);left:50%;width:var(--tgh-w);margin-left:calc(var(--tgh-w) / -2);aspect-ratio:760 / 746}
/* depth layers: their transform is written by the rAF loop (direct style writes, no inherited vars) */
.tgh-par{position:absolute;inset:0;will-change:transform}
.tgh-ghost{position:absolute;inset:0;opacity:var(--go);translate:calc(var(--gx) * 1%) 0;scale:var(--gs);transform-origin:50% 58%;animation:tgh-ghost-in 1.8s var(--tgh-ease) var(--gd) backwards}
@keyframes tgh-ghost-in{from{opacity:0;translate:0 0;scale:.9}}
.tgh-ghost img{animation:tgh-sway var(--dur,10s) ease-in-out infinite alternate}
@keyframes tgh-sway{from{transform:translate3d(calc(var(--sw,6px) * -1),var(--sh,3px),0)}to{transform:translate3d(var(--sw,6px),calc(var(--sh,3px) * -1),0)}}
.tgh-subject{position:absolute;inset:0;animation:tgh-subject-in 1.6s var(--tgh-ease) .1s backwards}
@keyframes tgh-subject-in{from{opacity:0;translate:0 36px;scale:1.05;filter:blur(18px)}}
.tgh-subject img{animation:tgh-breathe 8s ease-in-out 1.7s infinite alternate}
@keyframes tgh-breathe{from{transform:translate3d(0,0,0) scale(1)}to{transform:translate3d(0,-4px,0) scale(1.012)}}
.tgh-img{display:block;width:100%;height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none}

/* ---------- floating chips ---------- */
.tgh-par.tgh-par-tag{inset:auto}
.tgh-tag{animation:tgh-tag-in 1.1s var(--tgh-spring) var(--td,1s) backwards}
@keyframes tgh-tag-in{from{opacity:0;translate:0 18px;scale:.82}}
.tgh-tag-in{display:inline-flex;align-items:center;gap:.55rem;white-space:nowrap;padding:.45rem 1rem .45rem .85rem;border-radius:999px;
  font-size:.8125rem;font-weight:500;line-height:1.2;color:rgb(255 255 255 / .94);
  background:linear-gradient(180deg,rgb(255 255 255 / .17),rgb(255 255 255 / .07));
  border:1px solid rgb(255 255 255 / .22);
  box-shadow:inset 0 1px 0 rgb(255 255 255 / .2),0 14px 32px -12px rgb(0 18 28 / .65);
  -webkit-backdrop-filter:blur(10px) saturate(1.25);backdrop-filter:blur(10px) saturate(1.25);
  animation:tgh-bob var(--tdur,7s) ease-in-out var(--tdel,0s) infinite alternate}
.tgh-tag-in::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:#8defef;box-shadow:0 0 0 3px rgb(141 239 239 / .18),0 0 10px rgb(141 239 239 / .9)}
@keyframes tgh-bob{from{transform:translate3d(0,-4px,0)}to{transform:translate3d(0,5px,0)}}
.tgh-par-tag[data-i="0"]{left:12px;top:calc(var(--tgh-top) + var(--tgh-w) * .14)}
.tgh-par-tag[data-i="1"]{display:none}
.tgh-par-tag[data-i="2"]{right:12px;top:calc(var(--tgh-top) + var(--tgh-w) * .43)}
@media (min-width:640px){
  .tgh-par-tag[data-i="0"]{left:max(12px,calc(50% - var(--tgh-w) * .7));top:calc(var(--tgh-top) + var(--tgh-w) * .2)}
  .tgh-par-tag[data-i="1"]{display:block;left:max(12px,calc(50% - var(--tgh-w) * .52));top:calc(var(--tgh-top) + var(--tgh-w) * .39)}
  .tgh-par-tag[data-i="2"]{right:max(12px,calc(50% - var(--tgh-w) * .72));top:calc(var(--tgh-top) + var(--tgh-w) * .3)}
}

/* ---------- copy ---------- */
@media (min-width:1024px){.tgh-title{font-size:clamp(2.75rem,calc(var(--tgh-h) * .07),4.25rem)}.tgh-desc{font-size:clamp(1rem,calc(var(--tgh-h) * .021),1.125rem)}}
.tgh:not(.tgh-classic) .tgh-content{padding-top:calc(var(--tgh-top) - var(--tgh-nav) + var(--tgh-w) * .47 + 1.75rem)}
.tgh-content{padding-top:2rem;padding-bottom:calc(var(--tgh-wave) + 1.25rem);will-change:transform,opacity}
@media (min-width:1024px){.tgh-content{padding-bottom:calc(var(--tgh-wave) + 1.15rem)}}
.tgh-fade{animation:tgh-up 1s var(--tgh-ease) var(--d,0s) backwards}
@keyframes tgh-up{from{opacity:0;translate:0 24px;filter:blur(6px)}}
.tgh-nav{animation:tgh-down .9s var(--tgh-ease) .2s backwards}
@keyframes tgh-down{from{opacity:0;translate:0 -16px}}
.tgh-word{display:inline-block;animation:tgh-word 1.1s var(--tgh-ease) calc(.62s + var(--i,0) * .09s) backwards}
@keyframes tgh-word{from{opacity:0;translate:0 .5em;filter:blur(12px)}}
@supports ((-webkit-background-clip:text) or (background-clip:text)){
  .tgh-grad{background-image:linear-gradient(180deg,#fff 20%,rgb(255 255 255 / .72) 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
}
.tgh-dot{position:relative;width:.5rem;height:.5rem;border-radius:999px;background:currentColor;box-shadow:0 0 0 4px rgb(127 227 238 / .16)}
.tgh-dot::after{content:"";position:absolute;inset:0;border-radius:inherit;background:currentColor;animation:tgh-ping 2.6s ease-out infinite}
@keyframes tgh-ping{from{transform:scale(1);opacity:.55}to{transform:scale(3.2);opacity:0}}

/* ---------- mobile menu ---------- */
.tgh-menu{transition:opacity .25s ease,translate .35s var(--tgh-ease),visibility 0s linear 0s}
.tgh-menu[data-open="false"]{visibility:hidden;opacity:0;translate:0 -10px;pointer-events:none;transition:opacity .2s ease,translate .25s ease,visibility 0s linear .25s}
.tgh-bar{transition:translate .3s var(--tgh-ease),rotate .3s var(--tgh-ease)}
[aria-expanded="true"] > .tgh-burger > .tgh-bar-t{translate:0 6.25px;rotate:45deg}
[aria-expanded="true"] > .tgh-burger > .tgh-bar-b{translate:0 -6.25px;rotate:-45deg}

/* ---------- housekeeping ---------- */
.tgh-paused .tgh-ghost img,.tgh-paused .tgh-subject img,.tgh-paused .tgh-tag-in,.tgh-paused .tgh-dot::after{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){
  .tgh *,.tgh *::before,.tgh *::after{animation:none !important;transition-duration:.01ms !important}
  .tgh .tgh-par,.tgh .tgh-photo,.tgh .tgh-content{transform:none !important;scale:none !important;opacity:1 !important}
  .tgh .tgh-wave{transform:scaleY(0) !important}
}
`;

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

function ArrowIcon({ className }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true" focusable="false" fill="none">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BrandMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="30" height="30" rx="10" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeOpacity=".4" />
      <path d="M13.2 7h5.6v6.2H25v5.6h-6.2V25h-5.6v-6.2H7v-5.6h6.2z" fill="currentColor" />
    </svg>
  );
}

const pillBase =
  'inline-flex h-9 items-center rounded-full border px-4 text-[13px] font-medium no-underline transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const pillIdle = 'border-white/12 bg-white/[0.06] !text-white/85 hover:border-white/25 hover:bg-white/15 hover:!text-white';
const pillActive = 'border-white/30 bg-white/18 !text-white';

function HeroNav({ nav }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef(null);
  const links = nav.links ?? [];

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="tgh-nav relative z-30 border-b border-white/10">
      <nav
        aria-label={nav.label ?? 'Main'}
        className="tg-container grid h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-3 sm:h-20"
      >
        <div className="col-start-1 flex items-center justify-start">
          <Link
            href={nav.brandHref ?? '/'}
            className="inline-flex items-center gap-2.5 rounded-full text-[19px] font-semibold tracking-tight no-underline !text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rtl:tracking-normal"
          >
            {nav.logo ?? <BrandMark className="size-8 text-white" />}
            <span>{nav.brand}</span>
          </Link>
        </div>

        <ul className="col-start-2 m-0 hidden list-none items-center gap-1.5 p-0 md:flex">
          {links.map((l) => (
            <li key={`${l.href}-${l.label}`}>
              <Link
                href={l.href}
                aria-current={l.active ? 'page' : undefined}
                className={`${pillBase} ${l.active ? pillActive : pillIdle}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="col-start-3 flex items-center justify-end gap-2">
          {nav.cta ? (
            <Link
              href={nav.cta.href}
              className="group hidden h-10 items-center gap-2 rounded-full bg-white ps-4 pe-3.5 text-[13px] font-semibold no-underline !text-brand-ink shadow-[0_10px_24px_-10px_rgba(0,0,0,.5)] transition-transform duration-300 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex"
            >
              {nav.cta.label}
              <ArrowIcon className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
            </Link>
          ) : null}

          {links.length || nav.cta ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={nav.menuLabel ?? 'Menu'}
              onClick={() => setOpen((v) => !v)}
              className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:hidden"
            >
              <span className="tgh-burger relative block h-3.5 w-[18px]" aria-hidden="true">
                <span className="tgh-bar tgh-bar-t absolute inset-x-0 top-0 h-[1.5px] rounded bg-current" />
                <span className="tgh-bar tgh-bar-b absolute inset-x-0 bottom-0 h-[1.5px] rounded bg-current" />
              </span>
            </button>
          ) : null}
        </div>
      </nav>

      <div id={menuId} data-open={open ? 'true' : 'false'} className="tgh-menu absolute inset-x-0 top-full z-40 md:hidden">
        <div className="tg-container pt-2">
          <div className="rounded-3xl border border-white/15 bg-brand-ink/90 p-2 shadow-2xl backdrop-blur-xl">
            <ul className="m-0 flex list-none flex-col p-0">
              {links.map((l) => (
                <li key={`m-${l.href}-${l.label}`}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    aria-current={l.active ? 'page' : undefined}
                    className={`block rounded-2xl px-4 py-3 text-base font-medium no-underline transition-colors hover:bg-white/10 ${
                      l.active ? 'bg-white/10 !text-white' : '!text-white/90'
                    }`}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            {nav.cta ? (
              <Link
                href={nav.cta.href}
                onClick={() => setOpen(false)}
                className="mt-2 flex h-12 items-center justify-center gap-2 rounded-2xl bg-white text-[15px] font-semibold no-underline !text-brand-ink"
              >
                {nav.cta.label}
                <ArrowIcon className="size-4 rtl:-scale-x-100" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CurvedPageHero({
  copy = {},
  image,
  position = 'object-center',
  portrait,
  tags,
  cta,
  nav = DEFAULT_NAV,
  curved = true,
}) {
  const heroRef = useRef(null);
  const titleId = useId();

  const hasPortrait = Boolean(portrait?.subject);
  const chips = (tags ?? copy.tags ?? []).slice(0, 3);
  const action = cta ?? copy.cta;
  const words = String(copy.title ?? '').trim().split(/\s+/).filter(Boolean);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    // Depth layers and copy are driven by direct style writes on a handful of cached nodes.
    // (No inherited CSS variables: the browser never has to re-style the whole subtree on each frame.)
    const layers = Array.from(el.querySelectorAll('[data-depth]')).map((node) => ({
      node,
      kx: Number(node.dataset.kx) || 0,
      ky: Number(node.dataset.ky) || 0,
      ks: Number(node.dataset.ks) || 0,
      ghost: node.dataset.depth === 'ghost',
    }));
    const content = el.querySelector('.tgh-content');
    const photo = el.querySelector('.tgh-photo');
    const wave = el.querySelector('.tgh-wave');

    let raf = 0;
    let last = 0;
    let visible = true;
    let heroH = el.offsetHeight || 1;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let lastP = -1;
    let lastW = -1;
    let lastX = 9;
    let lastY = 9;

    const paintLayers = (x, y, p, withGhostFx) => {
      for (const l of layers) {
        l.node.style.transform = `translate3d(${(x * l.kx).toFixed(2)}px,${(y * l.ky + p * l.ks).toFixed(2)}px,0)`;
        if (withGhostFx && l.ghost) {
          l.node.style.scale = (1 - p * 0.14).toFixed(4);
          l.node.style.opacity = (1 - p * 0.95).toFixed(3);
        }
      }
    };

    const paintCopy = (p) => {
      if (content) {
        content.style.transform = `translate3d(0,${(-p * 26).toFixed(2)}px,0)`;
        content.style.opacity = (1 - p * 0.7).toFixed(3);
      }
      if (photo) photo.style.transform = `translate3d(0,${(p * 48).toFixed(2)}px,0)`;
    };

    const frame = (now) => {
      raf = 0;

      // reduced motion: CSS renders the final, static state — nothing to drive
      if (reduced.matches) return;

      const y = window.scrollY;

      // scroll progress that drives the depth layers
      const p = clamp(y / (heroH * 0.85), 0, 1);
      // bottom wave flattening (same curve as before)
      const wp = clamp(y / FLATTEN_DISTANCE_PX, 0, 1);
      const w = 1 - wp * wp * (3 - 2 * wp);

      // frame-rate independent pointer easing
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const k = 1 - Math.exp(-dt / 150);
      cx += (tx - cx) * k;
      cy += (ty - cy) * k;

      const scrolled = Math.abs(p - lastP) > 0.0004;
      const moved = Math.abs(cx - lastX) > 0.0006 || Math.abs(cy - lastY) > 0.0006;

      if (scrolled || moved) {
        paintLayers(cx, cy, p, scrolled);
        lastX = cx;
        lastY = cy;
      }
      if (scrolled) {
        paintCopy(p);
        lastP = p;
      }
      if (wave && Math.abs(w - lastW) > 0.0004) {
        wave.style.transform = `scaleY(${w.toFixed(4)})`;
        lastW = w;
      }

      const settling = Math.abs(tx - cx) > 0.0015 || Math.abs(ty - cy) > 0.0015;
      if (settling && visible) raf = window.requestAnimationFrame(frame);
      else last = 0;
    };

    const request = () => {
      if (!raf) raf = window.requestAnimationFrame(frame);
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      tx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
      ty = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
      request();
    };
    const onPointerLeave = () => {
      tx = 0;
      ty = 0;
      request();
    };

    const onMotionChange = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      request();
    };

    request();
    window.addEventListener('scroll', request, { passive: true });
    if (finePointer.matches) {
      el.addEventListener('pointermove', onPointerMove, { passive: true });
      el.addEventListener('pointerleave', onPointerLeave);
    }
    if (typeof reduced.addEventListener === 'function') {
      reduced.addEventListener('change', onMotionChange);
    } else if (typeof reduced.addListener === 'function') {
      reduced.addListener(onMotionChange);
    }

    let io;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        el.classList.toggle('tgh-paused', !visible);
        if (visible) request();
      });
      io.observe(el);
    }

    let ro;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        heroH = el.offsetHeight || 1;
        request();
      });
      ro.observe(el);
    }

    return () => {
      window.removeEventListener('scroll', request);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      if (typeof reduced.removeEventListener === 'function') {
        reduced.removeEventListener('change', onMotionChange);
      } else if (typeof reduced.removeListener === 'function') {
        reduced.removeListener(onMotionChange);
      }
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [hasPortrait, chips.length]);

  return (
    <section
      ref={heroRef}
      aria-labelledby={titleId}
      className={`tgh ${hasPortrait ? '' : 'tgh-classic'} ${curved ? '' : 'tgh-flat'} relative isolate flex w-full flex-col overflow-hidden bg-brand-deep text-white`}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Atmosphere: teal gradient, drifting light, film grain */}
      <div aria-hidden="true" className="tgh-layer tgh-bg" />

      {hasPortrait ? (
        <>
          {/* Echoes + sharp portrait */}
          <div aria-hidden="true" className="tgh-layer tgh-stage">
            <div className="tgh-box">
              {portrait.echo
                ? GHOSTS.map((g, i) => (
                    <div key={i} className="tgh-par" data-depth="ghost" data-kx={g.kx} data-ks="38">
                      <div className="tgh-ghost" style={{ '--gx': g.x, '--go': g.o, '--gs': g.s, '--gd': g.d }}>
                        <Image
                          src={portrait.echo}
                          alt=""
                          width={380}
                          height={373}
                          unoptimized
                          draggable={false}
                          className="tgh-img"
                          style={{ '--sw': `${g.sw}px`, '--sh': `${g.sh}px`, '--dur': `${g.dur}s` }}
                        />
                      </div>
                    </div>
                  ))
                : null}

              <div className="tgh-par" data-depth="layer" data-kx="-9" data-ky="-6" data-ks="64">
                <div className="tgh-subject">
                  <Image
                    src={portrait.subject}
                    alt=""
                    width={760}
                    height={746}
                    priority
                    draggable={false}
                    sizes="(min-width: 1024px) 620px, (min-width: 640px) 78vw, 100vw"
                    className="tgh-img"
                  />
                </div>
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="tgh-layer tgh-scrim" />

          {chips.length ? (
            <div aria-hidden="true" className="tgh-layer tgh-tags">
              {chips.map((label, i) => (
                <div
                  key={`${label}-${i}`}
                  className="tgh-par tgh-par-tag"
                  data-i={i}
                  data-depth="layer"
                  data-kx={TAG_DEPTH[i].kx}
                  data-ky={TAG_DEPTH[i].ky}
                  data-ks={TAG_DEPTH[i].ks}
                >
                  <div className="tgh-tag" style={{ '--td': `${1.1 + i * 0.14}s` }}>
                    <span className="tgh-tag-in" style={{ '--tdur': `${6.5 + i * 1.3}s`, '--tdel': `${-i * 1.7}s` }}>
                      {label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : image ? (
        <>
          <div aria-hidden="true" className="tgh-layer tgh-stage">
            <div className="tgh-photo">
              <Image src={image} alt="" fill priority sizes="100vw" className={`object-cover ${position}`} />
            </div>
          </div>
          <div aria-hidden="true" className="tgh-layer tgh-scrim-photo" />
        </>
      ) : null}

      {nav ? <HeroNav nav={nav} /> : null}

      {/* Copy — kept above the bottom wave in all viewports */}
      <div className="tgh-content tg-container relative z-20 mt-auto flex w-full flex-col items-center text-center">
        {copy.kicker ? (
          <span
            className="tgh-fade inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[rgb(4_30_42/0.55)] px-4 py-1.5 text-[13px] font-semibold text-brand-teal-light backdrop-blur-md"
            style={{ '--d': '0.5s' }}
          >
            <span className="tgh-dot" aria-hidden="true" />
            {copy.kicker}
          </span>
        ) : null}

        <h1
          id={titleId}
          className="tgh-title mx-auto mt-4 max-w-[20ch] text-[2.5rem] leading-[1.05] font-light tracking-[-0.03em] !text-white sm:text-6xl rtl:font-medium rtl:leading-[1.3] rtl:tracking-normal [text-wrap:balance]"
        >
          {words.map((word, i) => {
            const accent = word.match(/^(Healthcare)([.,!?;:]*)$/);
            return (
              <span key={`${word}-${i}`}>
                <span className="tgh-word" style={{ '--i': i }}>
                  <span className="tgh-grad">
                    {accent ? <><span className="tg-editorial">{accent[1]}</span>{accent[2]}</> : word}
                  </span>
                </span>{' '}
              </span>
            );
          })}
        </h1>

        {copy.description ? (
          <p
            className="tgh-fade tgh-desc mt-4 max-w-xl text-base leading-relaxed !text-white/80 sm:mt-5 sm:text-lg"
            style={{ '--d': `${0.7 + words.length * 0.09}s` }}
          >
            {copy.description}
          </p>
        ) : null}

        {action?.href ? (
          <div className="tgh-fade mt-7 sm:mt-8" style={{ '--d': `${0.85 + words.length * 0.09}s` }}>
            <Link
              href={action.href}
              className="group inline-flex h-[52px] items-center gap-3 rounded-full bg-white ps-7 pe-1.5 text-[15px] font-semibold no-underline !text-brand-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,.55)] transition-[translate,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-14px_rgba(0,0,0,.6)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <span>{action.label}</span>
              <span className="grid size-10 place-items-center rounded-full bg-brand-ink text-white transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
                <ArrowIcon className="size-4 rtl:-scale-x-100" />
              </span>
            </Link>
          </div>
        ) : null}
      </div>

      {/* Scroll-flattening bottom wave blended seamlessly into the following bg-surface section */}
      {curved ? (
        <div
          aria-hidden="true"
          className="tgh-wave pointer-events-none absolute inset-x-0 bottom-0 z-[5] origin-bottom text-background will-change-transform"
        >
          <svg
            viewBox="0 0 1440 150"
            preserveAspectRatio="none"
            className="block w-full rtl:scale-x-[-1]"
            style={{ height: 'var(--tgh-wave)' }}
            focusable="false"
          >
            <path
              fill="currentColor"
              d="M0 65C240 135 540 125 720 60S900 -5 1080 60C1260 125 1360 105 1440 70V150H0Z"
            />
          </svg>
        </div>
      ) : null}
    </section>
  );
}