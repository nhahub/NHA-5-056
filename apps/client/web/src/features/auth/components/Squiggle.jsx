import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

const LOOP =
  'M150 4C150.3 7.0 152.7 15.7 152.0 22.0C151.3 28.3 149.3 35.7 146.0 42.0C142.7 48.3 137.7 54.8 132.0 60.0C126.3 65.2 120.5 70.4 112.0 73.0C103.5 75.6 87.9 75.2 81.0 75.8C74.0 76.3 73.6 76.7 70.4 76.1C67.2 75.6 64.0 74.3 61.6 72.5C59.3 70.8 57.3 68.2 56.3 65.6C55.3 63.0 55.0 59.8 55.4 56.7C55.9 53.7 57.3 50.4 59.1 47.5C61.0 44.7 63.8 41.9 66.8 39.7C69.7 37.6 73.4 35.8 76.9 34.8C80.3 33.8 84.2 33.3 87.6 33.6C90.9 33.9 94.3 34.9 96.8 36.5C99.4 38.0 101.6 40.3 103.0 42.8C104.3 45.3 104.9 48.4 104.8 51.4C104.6 54.4 103.6 57.8 101.9 60.7C100.3 63.6 95.7 64.0 95.0 68.9C94.4 73.8 99.2 82.5 98.0 90.0C96.8 97.5 91.7 105.7 88.0 114.0C84.3 122.3 80.0 131.7 76.0 140.0C72.0 148.3 67.7 156.0 64.0 164.0C60.3 172.0 55.7 184.0 54.0 188.0';
const HEAD = 'M50.5 173.4L54 188L66.8 180.2';

/** Hand-drawn looping arrow over the mosaic. Mirrored in RTL by auth.css. */
export function Squiggle() {
  return (
    <svg
      viewBox="0 0 170 200"
      className={cn('auth-squiggle', tokens.text)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path className="auth-squiggle-line" d={LOOP} pathLength="1" />
      <path className="auth-squiggle-head" d={HEAD} pathLength="1" />
    </svg>
  );
}
