/** 75 -> "1:15" (Western digits, reads correctly inside Arabic text). */
export function formatSeconds(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return null;
  const seconds = Math.ceil(totalSeconds);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function nextResendAt(seconds) {
  return Date.now() + seconds * 1000;
}
