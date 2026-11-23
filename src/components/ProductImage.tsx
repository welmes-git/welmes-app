import { useCallback, useState, type ImgHTMLAttributes } from 'react';
import variants from '../data/imageVariants.json';
import { productImageSources, type ImageVariantMap, type ProductImageUse } from '../lib/productImage';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes'> & {
  src: string; use?: ProductImageUse; fallbackSrc?: string;
};

/** Preserve original URLs for SEO and recover once if an optimized resource fails. */
export default function ProductImage({ src, use = 'card', fallbackSrc, onError, loading = 'lazy', decoding = 'async', ...props }: Props) {
  const [failure, setFailure] = useState({ source: '', stage: 0 });
  const stage = failure.source === src ? failure.stage : 0;
  const optimized = productImageSources(src, use, variants as ImageVariantMap);
  const source = stage === 0 ? optimized : { src: stage === 2 && fallbackSrc ? fallbackSrc : src };
  const recover = useCallback(() => {
    if (stage === 0 && optimized.src !== src) { setFailure({ source: src, stage: 1 }); return true; }
    if (fallbackSrc && stage < 2) { setFailure({ source: src, stage: 2 }); return true; }
    return false;
  }, [stage, optimized.src, src, fallbackSrc]);
  const attachImage = useCallback((element: HTMLImageElement | null) => {
    // A preloaded SSR image can fail before React attaches its error listener.
    if (element?.complete && element.currentSrc && element.naturalWidth === 0) recover();
  }, [recover]);
  return <img ref={attachImage} {...props} {...source} loading={loading} decoding={decoding} onError={event => {
    if (!recover()) onError?.(event);
  }} />;
}
