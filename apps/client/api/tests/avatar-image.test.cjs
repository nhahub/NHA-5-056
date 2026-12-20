const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { normalizeAvatar, MAX_PHOTO_SIZE } = require('../src/utils/avatarImage');
const fixture = async (format = 'png', width = 1400, height = 700) => sharp({ create: { width, height, channels: 3, background: '#0B4A4F' } }).toFormat(format).toBuffer();
const file = (buffer, mimetype = 'image/png', originalname = 'avatar.png') => ({ buffer, mimetype, originalname, size: buffer.length });

test('decodes PNG, bounds dimensions, re-encodes to WebP', async () => {
  const output = await normalizeAvatar(file(await fixture()));
  const info = await sharp(output).metadata();
  assert.equal(info.format, 'webp'); assert.equal(info.width, 1024); assert.equal(info.height, 512);
  assert.equal(info.exif, undefined);
});
test('decodes JPEG and WebP', async () => {
  for (const [format, mime, ext] of [['jpeg','image/jpeg','jpg'],['webp','image/webp','webp']]) {
    const data = await normalizeAvatar(file(await fixture(format,32,32),mime,`avatar.${ext}`));
    assert.equal((await sharp(data).metadata()).format,'webp');
  }
});
test('rejects spoofed MIME type and mismatched extension', async () => {
  const data = await fixture();
  await assert.rejects(normalizeAvatar(file(data,'image/jpeg','avatar.jpg')), {statusCode:400});
  await assert.rejects(normalizeAvatar(file(data,'image/png','avatar.exe')), {statusCode:400});
});
test('rejects PNG magic bytes without a valid image, truncated JPEG and nonimage data', async () => {
  for (const data of [Buffer.from('89504e470d0a1a0a00000000','hex'), Buffer.from('not an image')]) await assert.rejects(normalizeAvatar(file(data)), {statusCode:400});
  const jpeg = await fixture('jpeg');
  await assert.rejects(normalizeAvatar(file(jpeg.subarray(0, 80),'image/jpeg','avatar.jpg')), {statusCode:400});
});
test('rejects empty, oversized and missing file', async () => {
  for (const data of [Buffer.alloc(0),Buffer.alloc(MAX_PHOTO_SIZE+1)]) await assert.rejects(normalizeAvatar(file(data)),{statusCode:400});
  await assert.rejects(normalizeAvatar(null),{statusCode:400});
});
test('rejects excessive pixel dimensions even with compressed input', async () => {
  const data = await fixture('png',5000,5000);
  await assert.rejects(normalizeAvatar(file(data)),{statusCode:400});
});
