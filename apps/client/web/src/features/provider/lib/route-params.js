const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Mongo ObjectId check for /visits/[id] and /services/[id] (anything else is a 404, not an API call). */
export function isObjectId(value) {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

export function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
