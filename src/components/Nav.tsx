"use client";

import { useLanguage } from "@/context/LanguageContext";
import { useSlider } from "@/context/SliderContext";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { useMounted } from "@/hooks/useMounted";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { siteConfig } from "@/content/site";
import type { NavLabelKey } from "@/content";
import { localizedPath, navLinks } from "@/content";
import { IconSoundCloud, IconInstagram, IconYouTube, IconTikTok, IconResidentAdvisor } from "./SocialIcons";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useSectionNav } from "@/hooks/useSectionNav";
import type { MobileSection } from "@/context/SliderContext";

/** Entrada por CSS (`.enter`): con framer el HTML traía la cabecera a opacidad 0 hasta hidratar. */
const headerEnter = {
  "--reveal-y": "-20px",
  "--reveal-duration": "0.5s",
  "--reveal-delay": "200ms",
  "--reveal-ease": "ease-out",
} as CSSProperties;

function getNavLabel(href: string, t: Record<NavLabelKey, string>) {
  const item = navLinks.find((l) => l.href === href);
  return item ? t[item.labelKey] : "";
}

/** Las tres rayas se cruzan por CSS (`.burger` en globals.css). */
function MenuButtonIcon({ open }: { open: boolean }) {
  return (
    <span className="burger relative flex h-5 w-6 flex-col justify-between items-stretch" data-open={open} aria-hidden>
      <span className="block h-0.5 w-full bg-white origin-center rounded-full" />
      <span className="block h-0.5 w-full bg-white origin-center rounded-full" />
      <span className="block h-0.5 w-full bg-white origin-center rounded-full" />
    </span>
  );
}

const SPY_IDS = ["presentacion", "principal", "eventos", "media", "rider", "contacto"] as const;

/**
 * Sección a la vista en la home de escritorio, para marcarla en la barra. Un
 * IntersectionObserver con la franja central de la pantalla como raíz: sin
 * listener de scroll. La bio (`#principal`) cuenta como presentación.
 */
function useActiveSection(enabled: boolean): MobileSection | null {
  const [active, setActive] = useState<MobileSection | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let observer: IntersectionObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;

    const start = () => {
      const nodes = SPY_IDS.map((id) => document.getElementById(id)).filter((n) => n !== null);
      // El árbol de escritorio puede llegar un instante después (chunk dinámico).
      if (nodes.length < SPY_IDS.length && tries++ < 20) {
        timer = setTimeout(start, 250);
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const id = entry.target.id;
            setActive(id === "principal" ? "presentacion" : (id as MobileSection));
          }
        },
        { rootMargin: "-45% 0px -55% 0px" }
      );
      nodes.forEach((n) => observer!.observe(n));
    };
    start();

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [enabled]);

  return enabled ? active : null;
}

/**
 * Enlaces y no botones: cada idioma es una URL, así que el HTML lleva un
 * `<a href>` a la otra versión —lo siguen los rastreadores y funciona sin JS—.
 * Con JS, `setLang` guarda la preferencia y conserva la sección (el hash).
 */
function LangSwitch({ variant }: { variant: "bar" | "drawer" }) {
  const { lang, setLang, t } = useLanguage();
  const pathname = usePathname();
  const idle = variant === "bar" ? "text-neutral-400 hover:text-white" : "text-neutral-300 hover:text-white";
  return (
    <div
      role="group"
      aria-label={t.navLanguage}
      className={
        variant === "bar"
          ? "flex items-center gap-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 px-1 py-1"
          : "flex gap-1 rounded-full bg-neutral-800 border border-neutral-600 px-1 py-1 w-fit"
      }
    >
      {(["es", "en"] as const).map((code) => (
        <a
          key={code}
          href={localizedPath(pathname, code)}
          hrefLang={code}
          onClick={(e) => {
            // Ctrl/Cmd/Mayús + clic abren en otra pestaña: eso es del navegador.
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            setLang(code);
          }}
          aria-current={lang === code ? "true" : undefined}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
            lang === code ? "bg-white text-black" : idle
          }`}
        >
          {code.toUpperCase()}
        </a>
      ))}
    </div>
  );
}

export default function Nav() {
  const { t } = useLanguage();
  const isMobile = useIsMobile();
  const { goToSlide, currentIndex, currentSection, menuOpen, setMenuOpen } = useSlider();
  const { goToSection, onHome, homeHref } = useSectionNav();
  const mounted = useMounted();
  const [scrolled, setScrolled] = useState(false);

  // Sólo la home móvil es un slider sin scroll de página; el resto, incluido
  // /eventos en el móvil, scrollea normal y la cabecera necesita su fondo.
  const onSlider = isMobile && onHome;

  useEffect(() => {
    if (onSlider) return;
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [onSlider]);

  useLockBodyScroll(menuOpen);

  const menuRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  // El botón que cierra el cajón está en la cabecera, fuera de él: entra en la
  // ronda de foco para que se pueda llegar con el teclado.
  useFocusTrap(menuRef, menuOpen, burgerRef);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, setMenuOpen]);

  const closeMenu = () => setMenuOpen(false);

  const spied = useActiveSection(!isMobile && onHome);
  // En móvil manda la sección del slider; en escritorio, la que está a la vista.
  // Fuera de la home sólo existe la ruta de eventos.
  const activeSection = !onHome ? "eventos" : isMobile ? currentSection : spied;

  const headerScrolled = onSlider
    ? currentSection !== "presentacion" || currentIndex > 0
    : scrolled;

  const mobileMenu = (
    <>
      <div
        data-open={menuOpen}
        className="drawer-backdrop fixed inset-0 bg-black/90 z-[9998]"
        onClick={closeMenu}
        aria-hidden
      />
      {/* Cerrado sigue en el DOM (así la salida se anima), pero `inert` y sin
          rol: ni se enfoca ni cuenta como diálogo abierto. Abierto no lleva
          `aria-modal`: escondería del lector de pantalla la cabecera, que es
          donde está el botón de cierre. Lo que se aparta es el fondo, que
          `ClientLayout` deja `inert`. */}
      <div
        ref={menuRef}
        data-open={menuOpen}
        inert={!menuOpen}
        className="drawer-panel fixed top-0 right-0 bottom-0 w-full max-w-[280px] z-[9999] flex flex-col bg-neutral-950 border-l border-neutral-700 shadow-2xl"
        style={{ boxShadow: "-10px 0 40px rgba(0,0,0,0.5)" }}
        role={menuOpen ? "dialog" : undefined}
        aria-label={menuOpen ? t.navMenu : undefined}
      >
            <div className="flex flex-col gap-0.5 pt-24 pb-8 px-6 overflow-y-auto">
              {navLinks.map(({ href, section }) => (
                <button
                  key={href}
                  type="button"
                  onClick={() => {
                    goToSection(section);
                    closeMenu();
                  }}
                  aria-current={activeSection === section ? "page" : undefined}
                  className={`py-3.5 px-4 rounded-lg text-left font-medium hover:bg-white/10 active:bg-white/15 transition w-full ${
                    activeSection === section ? "text-white bg-white/5" : "text-neutral-300"
                  }`}
                >
                  {getNavLabel(href, t)}
                </button>
              ))}
            </div>

            <div className="px-6 flex items-center gap-4">
              <a
                href={siteConfig.socials.soundcloud}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-lg text-neutral-400 hover:text-[#ff5500] hover:bg-white/10 transition"
                aria-label="SoundCloud"
              >
                <IconSoundCloud className="w-6 h-6" />
              </a>
              <a
                href={siteConfig.socials.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition"
                aria-label="Instagram"
              >
                <IconInstagram className="w-6 h-6" />
              </a>
              <a
                href={siteConfig.socials.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-lg text-neutral-400 hover:text-[#ff0000] hover:bg-white/10 transition"
                aria-label="YouTube"
              >
                <IconYouTube className="w-6 h-6" />
              </a>
              <a
                href={siteConfig.socials.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition"
                aria-label="TikTok"
              >
                <IconTikTok className="w-6 h-6" />
              </a>
              {siteConfig.socials.residentAdvisor && (
                <a
                  href={siteConfig.socials.residentAdvisor}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition"
                  aria-label="Resident Advisor"
                >
                  <IconResidentAdvisor className="w-6 h-6" />
                </a>
              )}
            </div>

            <div className="mt-6 px-6 pb-8">
              <LangSwitch variant="drawer" />
            </div>
      </div>
    </>
  );

  return (
    <>
      <header
        className={`enter fixed top-0 left-0 right-0 z-[10000] transition-all duration-300 pointer-events-auto select-auto ${
          headerScrolled ? "bg-black/90 backdrop-blur-xl border-b border-white/5" : "bg-transparent"
        }`}
        style={headerEnter}
      >
        <nav className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          {isMobile ? (
            <button
              type="button"
              onClick={() => {
                goToSection("presentacion");
                goToSlide(0);
              }}
              className="text-lg font-semibold text-white hover:opacity-80 transition text-left min-h-[44px] min-w-[44px] flex items-center"
            >
              {siteConfig.name}
            </button>
          ) : (
            <a
              // Fuera de la home no hay ancla a la que bajar: ahí el logo navega.
              href={onHome ? "#presentacion" : homeHref}
              onClick={(e) => {
                if (!onHome) return;
                e.preventDefault();
                document.getElementById("presentacion")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-lg font-semibold text-white hover:opacity-80 transition flex items-center min-h-[44px]"
            >
              {siteConfig.name}
            </a>
          )}

          <div className="hidden nav:flex items-center gap-1 md:gap-4">
            {navLinks.map(({ href, section }) =>
              isMobile ? (
                <button
                  key={href}
                  type="button"
                  onClick={() => goToSection(section)}
                  aria-current={activeSection === section ? "page" : undefined}
                  className={`text-sm font-medium transition px-3 py-2 rounded-lg hover:text-white min-h-[44px] ${
                    activeSection === section ? "text-white" : "text-neutral-400"
                  }`}
                >
                  {getNavLabel(href, t)}
                </button>
              ) : (
                <a
                  key={href}
                  href={onHome ? `#${section}` : `${homeHref}#${section}`}
                  aria-current={activeSection === section ? "location" : undefined}
                  className={`text-sm font-medium transition px-3 py-2 rounded-lg hover:text-white ${
                    activeSection === section ? "text-white" : "text-neutral-400"
                  }`}
                >
                  {getNavLabel(href, t)}
                </a>
              )
            )}
            <LangSwitch variant="bar" />
          </div>

          <button
            ref={burgerRef}
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="nav:hidden flex items-center justify-center w-10 h-10 rounded-lg text-white hover:bg-white/10 transition min-h-[44px] min-w-[44px]"
            aria-label={menuOpen ? t.navMenuClose : t.navMenuOpen}
            aria-expanded={menuOpen}
          >
            <MenuButtonIcon open={menuOpen} />
          </button>
        </nav>
      </header>

      {mounted && createPortal(mobileMenu, document.body)}
    </>
  );
}
