import { cn } from '@/lib/utils/cn';
import { MOSAIC_PHOTOS } from '../content/mosaic-photos';
import { MosaicPhoto } from './MosaicPhoto';
import { Squiggle } from './Squiggle';

/**
 * 3 × 4 grid of soft shapes and smiling faces (desktop only).
 * Shapes use logical corners, so the whole mosaic mirrors in RTL.
 */
const TILES = [
  { shape: 'leaf-se', tone: 'peach', photo: 'man' },
  { shape: 'leaf-es', tone: 'peach' },
  { shape: 'leaf-ss', tone: 'teal', photo: 'woman', eager: true },
  { shape: 'circle', tone: 'mist' },
  { shape: 'arch', tone: 'teal' },
  { shape: 'leaf-se', tone: 'mist' },
  { shape: 'bowl', tone: 'teal' },
  { shape: 'wide', tone: 'deep', photo: 'visit', wide: true },
  { shape: 'leaf-se', tone: 'mist', photo: 'couple' },
  { shape: 'circle', tone: 'mist' },
  { shape: 'petal', tone: 'peach' },
];

export function AuthMosaic() {
  return (
    <div className="auth-mosaic" aria-hidden="true">
      {TILES.map((tile, index) => (
        <div
          key={index}
          className={cn('auth-tile', `auth-tile--${tile.shape}`, `auth-tone--${tile.tone}`, tile.wide && 'col-span-2')}
          style={{ '--i': index }}
        >
          {tile.photo ? (
            <MosaicPhoto
              photo={MOSAIC_PHOTOS[tile.photo]}
              sizes={tile.wide ? '(min-width: 1024px) 34vw, 1px' : '(min-width: 1024px) 17vw, 1px'}
              eager={Boolean(tile.eager)}
            />
          ) : null}
        </div>
      ))}
      <Squiggle />
    </div>
  );
}
