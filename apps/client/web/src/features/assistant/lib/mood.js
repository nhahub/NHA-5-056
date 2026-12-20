/** How the mascot should feel right now: idle | happy | thinking | talking. */
export function deriveMood({ status, teaserVisible, hovered }) {
  if (status === 'thinking') return 'thinking';
  if (status === 'streaming') return 'talking';
  if (hovered || teaserVisible) return 'happy';
  return 'idle';
}
