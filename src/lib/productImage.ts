export type ProductImageUse = 'card' | 'detail' | 'thumbnail';
export type ImageVariant = { src: string; width: number; height: number; bytes: number };
export type ImageVariantMap = Record<string, { width: number; height: number; originalBytes: number; variants: ImageVariant[] }>;

const policies = {
  thumbnail: { preferred: 160, max: 320, sizes: '70px' },
  card: { preferred: 320, max: 640, sizes: '(min-width: 1280px) 280px, (min-width: 1024px) 24vw, (min-width: 640px) 32vw, 48vw' },
  detail: { preferred: 960, max: 1280, sizes: '(min-width: 1280px) 600px, (min-width: 768px) 48vw, calc(100vw - 32px)' },
} as const;

/** No URL rewriting for unmeasured originals. Browser receives only the small pilot map. */
export function productImageSources(src: string, use: ProductImageUse, manifest: ImageVariantMap) {
  const entry = manifest[src];
  if (!entry?.variants.length) return { src };
  const policy = policies[use];
  let variants = entry.variants.filter(variant => variant.width <= policy.max);
  if (!variants.length) variants = [entry.variants[0]];
  const preferred = variants.find(variant => variant.width >= policy.preferred) || variants[variants.length - 1];
  return { src: preferred.src, srcSet: variants.map(variant => `${variant.src} ${variant.width}w`).join(', '), sizes: policy.sizes };
}
