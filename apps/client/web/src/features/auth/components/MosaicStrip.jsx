import { cn } from '@/lib/utils/cn';
import { MOSAIC_PHOTOS } from '../content/mosaic-photos';
import { MosaicPhoto } from './MosaicPhoto';

/** The mosaic in one row, for phones and tablets (the big mosaic is desktop only). */
const STRIP = [
  { shape: 'leaf-se', tone: 'teal', photo: 'woman', eager: true },
  { shape: 'arch', tone: 'peach' },
  { shape: 'circle', tone: 'mist', photo: 'man' },
  { shape: 'leaf-es', tone: 'teal' },
  { shape: 'leaf-ss', tone: 'mist', photo: 'couple' },
];

export function MosaicStrip() {
  return (
    <div className="auth-strip mb-8 lg:hidden" aria-hidden="true">
      {STRIP.map((tile, index) => (
        <div
          key={index}
          className={cn('auth-tile', `auth-tile--${tile.shape}`, `auth-tone--${tile.tone}`)}
          style={{ '--i': index }}
        >
          {tile.photo ? <MosaicPhoto photo={MOSAIC_PHOTOS[tile.photo]} sizes="56px" eager={Boolean(tile.eager)} /> : null}
        </div>
      ))}
    </div>
  );
}
