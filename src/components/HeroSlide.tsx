"use client";

import Image from "next/image";
import { usePresentationContent } from "@/hooks/usePresentationContent";
import { useLanguage } from "@/context/LanguageContext";
import HeroActions from "./HeroActions";

export default function HeroSlide() {
  const { hero } = usePresentationContent();
  const { t } = useLanguage();

  return (
    <div className="flex-shrink-0 w-full h-[var(--slide-h)] flex flex-col px-6 relative overflow-hidden pt-20">
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/hero.webp"
          alt="Mara Ghodoy"
          fill
          className="hero-media object-cover object-[50%_30%]"
          preload
          fetchPriority="high"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.55)_0%,rgba(0,0,0,0.08)_24%,rgba(0,0,0,0.12)_46%,rgba(0,0,0,0.85)_74%,#000_100%)]" />
      </div>
      <div className="relative z-10 flex-1 flex flex-col justify-end pb-6 md:max-w-3xl md:mx-auto">
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-neutral-300">
          {hero.tagline}
        </p>
        <h1 className="mt-2 text-[clamp(3.25rem,17vw,5.5rem)] font-bold leading-[0.88] tracking-[-0.045em]">
          {hero.title}
        </h1>
        <div className="mt-5 border-t border-white/20 pt-4">
          <p className="text-lg font-medium text-white">{hero.subtitle}</p>
          <p className="mt-0.5 text-sm text-neutral-300">{hero.facts}</p>
        </div>
        <HeroActions className="mt-5" />
      </div>
      <div
        className="relative z-10 flex flex-col items-center pb-5"
        aria-hidden
      >
        <span className="text-[10px] text-white/85 uppercase tracking-widest mb-1.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          {t.heroSwipeHint}
        </span>
        <svg
          className="w-6 h-6 text-white/85 animate-bounce motion-reduce:animate-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      </div>
    </div>
  );
}
