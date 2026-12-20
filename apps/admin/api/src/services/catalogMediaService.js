'use strict';
// Public catalog illustrations ONLY. Never use the private evidence bucket or credentials.
const { randomUUID } = require('node:crypto');
const AppError = require('../utils/appError');
const MAX_BYTES = 5 * 1024 * 1024;
const FORMATS = new Set(['jpeg', 'png', 'webp']);
function config(env = process.env) {
  const endpoint = env.CATALOG_MEDIA_R2_ENDPOINT, bucket = env.CATALOG_MEDIA_R2_BUCKET;
  const accessKeyId = env.CATALOG_MEDIA_R2_ACCESS_KEY_ID, secretAccessKey = env.CATALOG_MEDIA_R2_SECRET_ACCESS_KEY;
  const base = env.CATALOG_MEDIA_PUBLIC_URL;
  try {
    const origin = new URL(base), s3 = new URL(endpoint);
    if (!bucket || !accessKeyId || !secretAccessKey || !env.R2_BUCKET || bucket === env.R2_BUCKET ||
        origin.protocol !== 'https:' || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/' ||
        s3.protocol !== 'https:' || s3.username || s3.password || s3.search || s3.hash || s3.pathname !== '/' ||
        accessKeyId === env.R2_ACCESS_KEY_ID || origin.origin === s3.origin || (env.COMMUNITY_ENABLED === 'true' && !env.COMMUNITY_R2_BUCKET?.trim()) ||
        (env.COMMUNITY_R2_BUCKET && bucket === env.COMMUNITY_R2_BUCKET.trim())) throw Error();
    return {endpoint:s3.origin, bucket, accessKeyId, secretAccessKey, base:origin.origin};
  } catch { throw new AppError('Dedicated public catalog image storage is not configured.',503); }
}
async function encodeImage(bytes, sharpFactory) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > MAX_BYTES) throw new AppError('Image must be nonempty and no larger than 5 MB.',400);
  try {
    const sharp = sharpFactory || require('sharp');
    const image = sharp(bytes,{limitInputPixels:16_000_000,failOn:'warning',animated:false});
    const meta = await image.metadata();
    if (!FORMATS.has(meta.format) || !meta.width || !meta.height || meta.width*meta.height>16_000_000 || (meta.pages || 1)>1) throw Error();
    return await image.rotate().resize({width:1200,height:900,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer();
  } catch (error) {
    if (error.code==='MODULE_NOT_FOUND') throw new AppError('Catalog image processor unavailable.',503);
    throw new AppError('Use a valid static JPEG, PNG or WebP image.',400);
  }
}
let activeUploads = 0;
async function uploadCatalogImage(bytes) {
  if (activeUploads >= 2) throw new AppError('Catalog image processing is busy. Please retry.',503);
  activeUploads++;
  try { return await performUpload(bytes); } finally { activeUploads--; }
}
async function performUpload(bytes) {
  const c = config();
  const body = await encodeImage(bytes);
  const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
  const client = new S3Client({region:'auto',endpoint:c.endpoint,forcePathStyle:true,credentials:{accessKeyId:c.accessKeyId,secretAccessKey:c.secretAccessKey},maxAttempts:2});
  const key = `catalog/${randomUUID()}.webp`;
  try {
    await client.send(new PutObjectCommand({Bucket:c.bucket,Key:key,Body:body,ContentType:'image/webp',CacheControl:'public, max-age=31536000, immutable'}),{abortSignal:AbortSignal.timeout(15000)});
    return {imageUrl:`${c.base}/${key}`};
  } catch { throw new AppError('Catalog image upload failed. Please retry.',503); }
  finally { client.destroy(); }
}
module.exports = {MAX_BYTES,config,encodeImage,uploadCatalogImage};
