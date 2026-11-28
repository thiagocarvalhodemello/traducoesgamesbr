import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Sparkles } from 'lucide-react';
import type { CarouselSlide } from '../types/portal';
import { resolveAssetUrl } from '../utils/assetUrl';

interface NewsCarouselProps {
  slides: CarouselSlide[];
  intervalSeconds?: number;
}

export const NewsCarousel: React.FC<NewsCarouselProps> = ({
  slides,
  intervalSeconds,
}) => {
  const activeSlides = useMemo(
    () => [...slides].filter((s) => s.active).sort((a, b) => a.order - b.order),
    [slides],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const navigate = useNavigate();

  const effectiveSeconds =
    typeof intervalSeconds === 'number' && !Number.isNaN(intervalSeconds)
      ? intervalSeconds
      : 6;

  useEffect(() => {
    if (index >= activeSlides.length) {
      setIndex(0);
    }
  }, [activeSlides.length, index]);

  useEffect(() => {
    if (activeSlides.length <= 1 || paused || effectiveSeconds <= 0) return;
    const clampedMs = Math.min(60, Math.max(2, effectiveSeconds)) * 1000;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeSlides.length);
    }, clampedMs);
    return () => window.clearInterval(timer);
  }, [activeSlides.length, paused, effectiveSeconds]);

  if (activeSlides.length === 0) {
    return null;
  }

  const current = activeSlides[index] ?? activeSlides[0];
  const prevSlide = () =>
    setIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  const nextSlide = () => setIndex((prev) => (prev + 1) % activeSlides.length);

  const handleLinkAction = (linkUrl: string) => {
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('#/')) {
      navigate(trimmed.slice(1));
      return;
    }
    if (trimmed.startsWith('/')) {
      navigate(trimmed);
      return;
    }
    if (trimmed.startsWith('#')) {
      const targetId = trimmed.slice(1);
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    window.open(trimmed, '_blank', 'noopener,noreferrer');
  };

  const isExternal =
    current.linkUrl.startsWith('http://') || current.linkUrl.startsWith('https://');

  return (
    <section
      aria-label="Carrossel de novidades"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-[#ffe600]" />
          <h2 className="font-display text-lg font-bold tracking-wider text-white uppercase sm:text-xl">
            Novidades & Destaques
          </h2>
        </div>
        <span className="font-mono-code text-xs text-[#00f0ff]">
          {String(index + 1).padStart(2, '0')} / {String(activeSlides.length).padStart(2, '0')}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-[#00f0ff]/40 bg-[#0d0a1f] shadow-[0_0_40px_rgba(0,240,255,0.16)]">
        <div className="relative aspect-[16/9] w-full sm:aspect-[21/9]">
          <img
            src={resolveAssetUrl(current.imageUrl)}
            alt={current.title}
            className="h-full w-full object-cover object-center transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07060f]/95 via-[#07060f]/70 to-transparent" />
          <div className="crt-overlay pointer-events-none absolute inset-0 opacity-35" />

          {/* Slide content */}
          <div className="absolute inset-0 flex flex-col justify-end p-5 sm:justify-center sm:p-10 md:max-w-2xl">
            {current.badge && (
              <span className="mb-2.5 inline-flex w-fit items-center rounded border border-[#ff2a85]/70 bg-[#ff2a85]/20 px-2.5 py-1 font-pixel text-[10px] tracking-wider text-[#ffe600] shadow-[0_0_12px_rgba(255,42,133,0.4)]">
                {current.badge}
              </span>
            )}
            <h3 className="font-display text-xl font-black tracking-wide text-white drop-shadow sm:text-3xl md:text-4xl">
              {current.title}
            </h3>
            {current.subtitle && (
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-200 sm:mt-3 sm:text-base">
                {current.subtitle}
              </p>
            )}
            {current.linkUrl && (
              <div className="mt-4 sm:mt-6">
                {current.linkUrl.startsWith('#/') ? (
                  <Link
                    to={current.linkUrl.slice(1)}
                    className="neon-btn-cyan inline-flex items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold tracking-wider uppercase sm:px-5 sm:py-2.5"
                  >
                    {current.ctaLabel || 'Saiba Mais'}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleLinkAction(current.linkUrl)}
                    className="neon-btn-cyan inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold tracking-wider uppercase sm:px-5 sm:py-2.5"
                  >
                    {current.ctaLabel || 'Acessar'}
                    {isExternal && <ExternalLink className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Prev/Next controls */}
          {activeSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Slide anterior"
                className="absolute top-1/2 left-3 -translate-y-1/2 cursor-pointer rounded-full border border-[#00f0ff]/40 bg-[#07060f]/75 p-2 text-[#00f0ff] backdrop-blur transition hover:border-[#00f0ff] hover:bg-[#00f0ff]/20"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Próximo slide"
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full border border-[#00f0ff]/40 bg-[#07060f]/75 p-2 text-[#00f0ff] backdrop-blur transition hover:border-[#00f0ff] hover:bg-[#00f0ff]/20"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Bottom dot controls */}
        {activeSlides.length > 1 && (
          <div className="flex items-center justify-center gap-2 border-t border-[#00f0ff]/20 bg-[#07060f]/90 px-4 py-2.5">
            {activeSlides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Ir para slide ${idx + 1}: ${slide.title}`}
                onClick={() => setIndex(idx)}
                className={`h-2.5 cursor-pointer rounded-full transition-all ${
                  idx === index
                    ? 'w-8 bg-gradient-to-r from-[#00f0ff] to-[#ff2a85] shadow-[0_0_10px_rgba(0,240,255,0.7)]'
                    : 'w-2.5 bg-slate-600 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
