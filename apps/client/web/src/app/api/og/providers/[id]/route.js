import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { getPublicProvider } from '@/features/provider/api/provider-server';
import { initials } from '@/features/provider/lib/format';
import { absolutePhotoUrl } from '@/features/provider/lib/photo';
import { OG_COLORS as C, OG_PROFESSION } from '@/features/provider/og/og-theme';

const SIZE = { width: 1200, height: 630 };
const OBJECT_ID = /^[a-f\d]{24}$/i;

const FONT_DIR = join(process.cwd(), 'src/features/provider/og/fonts');
const BRAND_DIR = join(process.cwd(), 'public/images/brand');
const ARABIC = /[؀-ۿ]/;

function displayName(fullName = '') {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return ARABIC.test(fullName) ? (words[0] ?? '') : words.slice(0, 2).join(' ');
}

/** The site logo files as data URLs (the renderer needs images inline). A missing file falls back to text. */
async function loadBrandImage(file) {
  try {
    return `data:image/png;base64,${(await readFile(join(BRAND_DIR, file))).toString('base64')}`;
  } catch {
    return null;
  }
}

/** Photo as a data URL, so a slow or missing photo never breaks the image. */
async function loadPhoto(url) {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    return `data:${type};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

function Star() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24">
      <path fill={C.accent} d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" />
    </svg>
  );
}

function Check() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24">
      <path fill="none" stroke={C.accent} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.2 4.2L19 7" />
    </svg>
  );
}

/**
 * Social preview for a public provider page: GET /api/og/providers/<id> (1200×630 PNG).
 * A route handler (not opengraph-image.js) so the URL has no locale prefix and can be cached by a CDN.
 */
export async function GET(_request, { params }) {
  const { id } = await params;
  const data = OBJECT_ID.test(id) ? await getPublicProvider(id).catch(() => null) : null;
  const provider = data?.provider ?? null;

  const [latin, arabic, photo, wordmark, appIcon] = await Promise.all([
    readFile(join(FONT_DIR, 'plex-latin-600.woff')),
    readFile(join(FONT_DIR, 'plex-arabic-600.woff')),
    loadPhoto(absolutePhotoUrl(provider?.photoUrl)),
    loadBrandImage('wordmark-on-dark.png'),
    provider ? null : loadBrandImage('icon.png'),
  ]);

  const name = provider ? displayName(provider.fullName) : 'Tabibi Go';
  const profession = OG_PROFESSION[provider?.profession?.key ?? 'other'];
  const rating = provider?.ratingCount ? `${Number(provider.ratingAvg).toFixed(1)} (${provider.ratingCount})` : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          padding: '72px 80px',
          color: C.fg,
          fontFamily: 'PlexLa, PlexAr',
          backgroundImage: `linear-gradient(135deg, ${C.bg}, ${C.bg2})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            right: 70,
            bottom: -150,
            width: 440,
            height: 600,
            borderRadius: '220px 220px 0 0',
            background: C.shape,
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 34, color: C.muted }}>
            {wordmark ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={wordmark} alt="Tabibi Go" width={212} height={54} />
            ) : (
              'Tabibi Go'
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 96, lineHeight: 1.1 }}>{name}</div>
            <div style={{ fontSize: 40, marginTop: 14, color: C.muted }}>{profession}</div>
            <div style={{ display: 'flex', marginTop: 34 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '10px 22px',
                  borderRadius: 999,
                  border: `2px solid ${C.pillBorder}`,
                  background: C.pill,
                  fontSize: 28,
                }}
              >
                <Check />
                <span style={{ marginLeft: 10 }}>Verified</span>
              </div>
              {rating ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    marginLeft: 16,
                    padding: '10px 22px',
                    borderRadius: 999,
                    border: `2px solid ${C.pillBorder}`,
                    background: C.pill,
                    fontSize: 28,
                  }}
                >
                  <Star />
                  <span style={{ marginLeft: 10 }}>{rating}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 420 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 330,
              height: 330,
              borderRadius: 999,
              border: `12px solid ${C.ring}`,
              background: C.photoBg,
              overflow: 'hidden',
              fontSize: 120,
            }}
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
              <img src={photo} width={306} height={306} style={{ objectFit: 'cover' }} />
            ) : appIcon ? (
              // The site card (no provider) shows the app icon instead of initials.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={appIcon} alt="Tabibi Go" width={306} height={306} />
            ) : (
              initials(provider?.fullName ?? 'Tabibi Go')
            )}
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: { 'cache-control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' },
      fonts: [
        { name: 'PlexLa', data: latin, weight: 600, style: 'normal' },
        { name: 'PlexAr', data: arabic, weight: 600, style: 'normal' },
      ],
    },
  );
}
