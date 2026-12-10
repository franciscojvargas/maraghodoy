"use client";

import { useRef, useEffect, useLayoutEffect } from "react";
import React from "react";
import { useSlider } from "@/context/SliderContext";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useViewportHeight } from "@/hooks/useViewportHeight";

const SWIPE_THRESHOLD = 35;
/** Un trackpad dispara decenas de eventos por gesto: sin freno, un gesto se comía cuatro pases. */
const WHEEL_COOLDOWN_MS = 500;

function SliderInner({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { currentIndex, setTotalSlides, goToSlide, menuOpen } = useSlider();
  const slides = React.Children.toArray(children);
  const total = slides.length;
  const touchStartY = useRef(0);

  useLayoutEffect(() => {
    setTotalSlides(total);
  }, [total, setTotalSlides]);

  const isMobile = useIsMobile();
  useLockBodyScroll(isMobile);

  useEffect(() => {
    if (!isMobile) return;
    const html = document.documentElement;
    const body = document.body;
    html.style.height = "100%";
    body.style.height = "100%";
    return () => {
      html.style.height = "";
      body.style.height = "";
    };
  }, [isMobile]);

  const slideHeight = useViewportHeight();
  const trackRef = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);

  // El desplazamiento se escribe a mano en el nodo y lo interpola una
  // transición CSS (`.slider-track`): sin JS por fotograma.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || !slideHeight) return;

    // Si lo que ha cambiado es el alto (un giro de pantalla, o el primer
    // montaje), se recoloca en seco: deslizar ahí se vería como un salto.
    const instant = lastHeight.current !== slideHeight;
    lastHeight.current = slideHeight;

    track.dataset.instant = instant ? "true" : "false";
    track.style.transform = `translate3d(0, ${-currentIndex * slideHeight}px, 0)`;
  }, [currentIndex, slideHeight]);

  const currentIndexRef = useRef(currentIndex);
  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  const lastWheel = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = Date.now();
      if (now - lastWheel.current < WHEEL_COOLDOWN_MS) return;
      const idx = currentIndexRef.current;
      if (e.deltaY > 30) {
        lastWheel.current = now;
        goToSlide(idx + 1);
      } else if (e.deltaY < -30) {
        lastWheel.current = now;
        goToSlide(idx - 1);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [goToSlide]);

  useEffect(() => {
    // Con el cajón abierto las flechas no son para el slider que queda detrás.
    if (menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = currentIndexRef.current;
      if (e.key === "ArrowDown" || e.key === "PageDown") goToSlide(idx + 1);
      else if (e.key === "ArrowUp" || e.key === "PageUp") goToSlide(idx - 1);
      else if (e.key === "Home") goToSlide(0);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToSlide, menuOpen]);

  /** En qué borde estaba el bloque con scroll propio al empezar el gesto. */
  const touchEdges = useRef({ atTop: true, atBottom: true });

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    // Dentro de un bloque con scroll propio (texto que no cabe en el pase), el
    // gesto es para leer: sólo cambia de pase si ya estaba en el borde antes de
    // empezar. Medido al soltar, un gesto que llega al final también pasaría de
    // pase. Sin desborde los dos bordes son ciertos y todo funciona como siempre.
    const container = (e.target as Element).closest?.("[data-scroll-container]") as HTMLElement | null;
    touchEdges.current = container
      ? {
          atTop: container.scrollTop <= 1,
          atBottom: container.scrollTop + container.clientHeight >= container.scrollHeight - 1,
        }
      : { atTop: true, atBottom: true };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const delta = touchStartY.current - e.changedTouches[0].clientY;
    const idx = currentIndexRef.current;
    const maxIndex = Math.max(0, total - 1);
    const { atTop, atBottom } = touchEdges.current;

    if (delta > SWIPE_THRESHOLD && atBottom && idx < maxIndex) goToSlide(idx + 1);
    else if (delta < -SWIPE_THRESHOLD && atTop && idx > 0) goToSlide(idx - 1);
  };

  return (
    <div
      ref={ref}
      className="h-full overflow-hidden touch-manipulation"
      onTouchStartCapture={handleTouchStart}
      onTouchEndCapture={handleTouchEnd}
    >
      <div ref={trackRef} className="slider-track flex h-full flex-col">
        {/* Sólo el pase a la vista es interactivo. Si el foco pudiera entrar en
            otro (tabulando, o con un lector de pantalla), el navegador
            desplazaría este contenedor para enseñarlo y el slider, que sólo
            sabe de su `transform`, se quedaría descuadrado. */}
        {slides.map((slide, i) => (
          <div key={i} className="h-[var(--slide-h)] w-full shrink-0" inert={i !== currentIndex}>
            {slide}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function VerticalSlider({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-full w-full overflow-hidden bg-black">
      <SliderInner>{children}</SliderInner>
    </div>
  );
}
