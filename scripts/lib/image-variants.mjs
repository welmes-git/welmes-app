import { createHash } from 'node:crypto';
import sharp from 'sharp';

export const IMAGE_POLICY = 'webp-q88-effort5-v1';
export const IMAGE_WIDTHS = [160, 320, 640, 960, 1280];
export const imageHash = buffer => createHash('sha256').update(IMAGE_POLICY).update(buffer).digest('hex').slice(0, 24);

/** Build-time only: preserve original bytes; never upscale or publish a larger replacement. */
export async function imageVariants(buffer) {
  const metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
  if ((metadata.pages || 1) > 1 || !['jpeg', 'png', 'webp'].includes(metadata.format)) return null;
  const swapped = [5, 6, 7, 8].includes(metadata.orientation);
  const width = swapped ? metadata.height : metadata.width;
  const height = swapped ? metadata.width : metadata.height;
  if (!width || !height) throw Error('Missing image dimensions');
  const variants = [];
  const seen = new Set();
  for (const target of IMAGE_WIDTHS) {
    const { data, info } = await sharp(buffer, { limitInputPixels: 40_000_000 }).rotate()
      .resize({ width: target, withoutEnlargement: true }).webp({ quality: 88, effort: 5 }).toBuffer({ resolveWithObject: true });
    if (seen.has(info.width)) continue;
    seen.add(info.width);
    if (data.length >= buffer.length * 0.9) continue;
    variants.push({ width: info.width, height: info.height, bytes: data.length, data });
  }
  return { hash: imageHash(buffer), width, height, originalBytes: buffer.length, variants };
}
