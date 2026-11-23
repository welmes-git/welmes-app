import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
export interface BrandSlide { desktop: string; mobile: string; title: string }
export default function BrandSlideshow({ slides }: { slides: BrandSlide[] }) {
  const { t, i18n } = useTranslation();
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [hidden, setHidden] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    const visibility = () => setHidden(document.hidden);
    update(); visibility(); preference.addEventListener('change', update); document.addEventListener('visibilitychange', visibility);
    return () => { preference.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
  }, []);
  const rotating = playing && !hovered && !focused && !reducedMotion && !hidden;
  useEffect(() => {
    if (!rotating || slides.length < 2) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % slides.length), 6000);
    return () => window.clearInterval(timer);
  }, [rotating, slides.length]);
  const select = (index: number) => { setPlaying(false); setActive((index + slides.length) % slides.length); };
  if (!slides.length) return null;
  const slide = slides[active % slides.length];
  return <section aria-label={t('brands.slideshow')} aria-roledescription={t('brands.carousel')} className="mb-8 overflow-hidden border border-line rounded-sm" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }} onKeyDown={e => { if (e.key === 'ArrowLeft') {e.preventDefault();select(active-1);} if (e.key === 'ArrowRight') {e.preventDefault();select(active+1);} }}>
    <div className="relative touch-pan-y bg-sunken" onTouchStart={e => {touch.current = {x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e => {
      if (!touch.current) return;
      const dx=e.changedTouches[0].clientX-touch.current.x,dy=e.changedTouches[0].clientY-touch.current.y;
      if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)) select(active+(dx<0?1:-1));touch.current=null;
    }}>
      <picture className="block aspect-[1200/2223] min-[750px]:aspect-[4584/2500]">
        <source media="(max-width: 749px)" srcSet={slide.mobile} />
        <img src={slide.desktop} alt={i18n.language === 'fil' ? ([
          'THE TOKYO FAIRY — koleksiyon ng pangangalaga sa balat',
          'THE TOKYO FAIRY — lotion at serum',
          'THE TOKYO FAIRY RESTART — eye sheet mask',
          'THE TOKYO FAIRY — NMN36000',
        ][active % 4] || slide.title) : slide.title} width="1600" height="873" className="block w-full h-full object-contain" decoding="async" />
      </picture>
      <button aria-label={t('brands.previousSlide')} onClick={() => select(active-1)} className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-white/90 text-ink-900 shadow-sm"><ChevronLeft size={20} /></button>
      <button aria-label={t('brands.nextSlide')} onClick={() => select(active+1)} className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-white/90 text-ink-900 shadow-sm"><ChevronRight size={20} /></button>
    </div>
    <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-3 bg-white">
      <p aria-live={rotating ? 'off' : 'polite'} className="text-xs text-ink-500 tabular-nums">{active+1} / {slides.length}</p>
      <div className="flex items-center gap-1" role="group" aria-label={t('brands.selectSlide')}>
        {slides.map((item,index) => <button key={item.desktop} aria-label={t('brands.slideNumber',{number:index+1})} aria-pressed={active===index} onClick={() => select(index)} className="flex h-9 w-9 items-center justify-center"><span className={`block rounded-full ${active===index?'w-5 h-1.5 bg-ink-900':'w-1.5 h-1.5 bg-ink-300'}`} /></button>)}
      </div>
      {!reducedMotion && <button aria-label={playing?t('brands.pauseSlides'):t('brands.playSlides')} aria-pressed={playing} onClick={() => setPlaying(value => !value)} className="flex h-9 w-9 items-center justify-center text-ink-700">{playing?<Pause size={16}/>:<Play size={16}/>}</button>}
    </div>
  </section>;
}
