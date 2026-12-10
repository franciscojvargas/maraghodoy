"use client";

import { useLanguage } from "@/context/LanguageContext";
import { useSectionNav } from "@/hooks/useSectionNav";
import type { MobileSection } from "@/context/SliderContext";

const base =
  "inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full px-5 text-sm font-semibold transition sm:px-6";

/**
 * Las dos cosas que busca quien abre un press kit: oír a la artista y
 * contratarla. Son enlaces con ancla para que funcionen antes de hidratar; con
 * JS, `goToSection` hace el salto correcto en cada modo (slider o scroll).
 */
export default function HeroActions({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const { goToSection } = useSectionNav();

  const jump = (section: MobileSection) => (e: React.MouseEvent) => {
    e.preventDefault();
    goToSection(section);
  };

  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <a href="#media" onClick={jump("media")} className={`${base} bg-white text-black hover:bg-neutral-200`}>
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden>
          <path d="M8 5.14v13.72c0 .8.87 1.3 1.56.88l10.5-6.86a1.05 1.05 0 0 0 0-1.76L9.56 4.26A1.04 1.04 0 0 0 8 5.14z" />
        </svg>
        {t.heroListen}
      </a>
      <a
        href="#contacto"
        onClick={jump("contacto")}
        className={`${base} border border-white/40 bg-black/30 text-white backdrop-blur-sm hover:border-white/70 hover:bg-white/10`}
      >
        {t.heroBooking}
        <span aria-hidden>→</span>
      </a>
    </div>
  );
}
