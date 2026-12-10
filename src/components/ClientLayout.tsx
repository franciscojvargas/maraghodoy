"use client";

import { usePathname } from "next/navigation";
import { LanguageProvider } from "@/context/LanguageContext";
import { SliderProvider, useSlider } from "@/context/SliderContext";
import Nav from "./Nav";
import LanguageSuggestion from "./LanguageSuggestion";

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { menuOpen } = useSlider();
  const isHome = pathname === "/" || pathname === "/en";

  // Con el cajón abierto el fondo queda `inert`: ni el foco ni el lector de
  // pantalla salen de la cabecera —que tiene el botón de cierre— y el cajón.
  if (!isHome) {
    return (
      <>
        <Nav />
        <div inert={menuOpen}>{children}</div>
      </>
    );
  }

  return (
    <div className="max-md:h-[var(--slide-h)] max-md:overflow-hidden max-md:flex max-md:flex-col md:contents">
      <Nav />
      <div
        inert={menuOpen}
        className="max-md:flex-1 max-md:min-h-0 max-md:max-h-[var(--slide-h)] max-md:overflow-hidden"
      >
        {children}
      </div>
    </div>
  );
}

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <SliderProvider>
        <Shell>{children}</Shell>
        <LanguageSuggestion />
      </SliderProvider>
    </LanguageProvider>
  );
}
