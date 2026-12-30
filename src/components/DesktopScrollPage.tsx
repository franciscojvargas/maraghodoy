"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { CSSProperties } from "react";
import { usePresentationContent } from "@/hooks/usePresentationContent";
import PrincipalContent from "@/components/PrincipalContent";
import HeroActions from "@/components/HeroActions";

const EventsSection = dynamic(() => import("@/components/EventsSection"), { ssr: true });
const MediaSection = dynamic(() => import("@/components/MediaSection"), { ssr: true });
const RiderSection = dynamic(() => import("@/components/RiderSection"), { ssr: true });
const ContactSection = dynamic(() => import("@/components/ContactSection"), { ssr: true });
const Footer = dynamic(() => import("@/components/Footer"), { ssr: true });

/**
 * Entrada del hero por CSS (`.enter`): la anima el navegador al pintar, sin
 * esperar a JS. Con framer el título salía en el HTML a opacidad 0 hasta hidratar.
 */
const heroEnter = (i: number, y: number, duration: number) =>
  ({
    "--reveal-y": `${y}px`,
    "--reveal-duration": `${duration}s`,
    "--reveal-delay": `${200 + i * 120}ms`,
    "--reveal-ease": "cubic-bezier(0.22, 1, 0.36, 1)",
  }) as CSSProperties;

export default function DesktopScrollPage() {
  const { hero } = usePresentationContent();

  return (
    <main>
      <section
        id="presentacion"
        className="relative flex min-h-screen flex-col justify-end overflow-hidden px-6 pb-12 pt-24 lg:pb-16"
      >
        <div className="absolute inset-0 z-0">
          <Image
            src="/images/hero.webp"
            alt="Mara Ghodoy"
            fill
            className="hero-media object-cover object-[50%_46%]"
            preload
            fetchPriority="high"
            sizes="100vw"
          />
          {/* Oscuro arriba para la barra y abajo para el titular; el centro,
              donde está la cara, queda casi limpio. */}
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.6)_0%,rgba(0,0,0,0.1)_26%,rgba(0,0,0,0.15)_48%,rgba(0,0,0,0.82)_80%,#000_100%)]" />
        </div>
        <div className="relative z-10 mx-auto w-full max-w-6xl">
          <p
            className="enter text-xs font-medium uppercase tracking-[0.28em] text-neutral-300"
            style={heroEnter(0, 16, 0.7)}
          >
            {hero.tagline}
          </p>
          <h1
            className="enter enter-solid mt-3 text-[clamp(4rem,11vw,10.5rem)] font-bold leading-[0.88] tracking-[-0.045em]"
            style={heroEnter(1, 32, 0.9)}
          >
            {hero.title}
          </h1>
          <div
            className="enter mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 border-t border-white/20 pt-6"
            style={heroEnter(2, 24, 0.8)}
          >
            <div>
              <p className="text-xl font-medium text-white">{hero.subtitle}</p>
              <p className="mt-1 text-sm text-neutral-300">{hero.facts}</p>
            </div>
            <HeroActions />
          </div>
        </div>
      </section>

      <section id="principal" className="pt-16">
        <PrincipalContent />
      </section>

      <section id="eventos" className="pt-16">
        <EventsSection variant="teaser" />
      </section>

      <section id="media" className="pt-16">
        <MediaSection />
      </section>

      <section id="rider" className="pt-16">
        <RiderSection />
      </section>

      <section id="contacto" className="pt-16">
        <ContactSection />
      </section>

      <div className="pt-4">
        <Footer />
      </div>
    </main>
  );
}
