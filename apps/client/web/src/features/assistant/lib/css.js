/**
 * Class names for the widget's CSS files. Each file prefixes its classes ("asst-panel-composer") and
 * scopedClasses('asst-panel').composer returns that name, so components read like CSS modules (s.composer).
 */
export function scopedClasses(prefix) {
  return new Proxy(Object.create(null), {
    get: (_, key) => (typeof key === 'string' && key !== 'then' && !key.startsWith('__') ? `${prefix}-${key}` : undefined),
  });
}
