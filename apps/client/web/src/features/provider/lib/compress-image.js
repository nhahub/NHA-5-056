/** Same rules as the Client API upload middleware: JPEG, PNG, WebP or PDF, up to 5 MB. */
export const ACCEPTED_DOCUMENT_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
export const ACCEPTED_PHOTO_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const COMPRESS_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_EDGE = 2000;

export class UploadPrepError extends Error {
  constructor(code) {
    super(code);
    this.name = 'UploadPrepError';
    this.code = code; // 'type' | 'size'
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Validates a file and shrinks big photos on the device before upload
 * (phone camera shots are often 4–8 MB; the documents stay readable at 2000px).
 */
export async function prepareUpload(file, { accept = ACCEPTED_DOCUMENT_TYPES, maxEdge = MAX_EDGE } = {}) {
  if (!file || !accept.includes(file.type)) throw new UploadPrepError('type');

  const isImage = file.type.startsWith('image/');
  if (!isImage || file.size <= COMPRESS_ABOVE_BYTES) {
    if (file.size > MAX_UPLOAD_BYTES) throw new UploadPrepError('size');
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    if (!blob) throw new Error('encode');
    const name = file.name.replace(/\.[^.]+$/, '') || 'photo';
    const compressed = new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
    if (compressed.size > MAX_UPLOAD_BYTES) throw new UploadPrepError('size');
    return compressed;
  } catch (error) {
    if (error instanceof UploadPrepError) throw error;
    if (file.size > MAX_UPLOAD_BYTES) throw new UploadPrepError('size');
    return file;
  }
}
