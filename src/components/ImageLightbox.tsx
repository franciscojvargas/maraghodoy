"use client";

import { useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { useMounted } from "@/hooks/useMounted";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useBackToClose } from "@/hooks/useBackToClose";
import { useLanguage } from "@/context/LanguageContext";

const SWIPE_THRESHOLD = 50;
/** Algo por encima de 1: el navegador puede dar 1,0001 sin que haya zoom. */
const MAX_SWIPE_SCALE = 1.05;

type ImageItem = { src: string; alt: string };

export function ImageLightbox({
  images,
  currentIndex,
  onClose,
  onSelectIndex,
}: {
  images: readonly ImageItem[];
  currentIndex: number;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}) {
  const { t } = useLanguage();
  const image = images[currentIndex];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < images.length - 1;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrev) onSelectIndex(currentIndex - 1);
      if (e.key === "ArrowRight" && hasNext) onSelectIndex(currentIndex + 1);
    },
    [onClose, onSelectIndex, currentIndex, hasPrev, hasNext]
  );

  useLockBodyScroll();
  useBackToClose(onClose);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    [images[currentIndex - 1], images[currentIndex + 1]].forEach((adjacent) => {
      if (adjacent) new window.Image().src = adjacent.src;
    });
  }, [images, currentIndex]);

  const rootRef = useRef<HTMLDivElement>(null);
  useFocusTrap(rootRef, true);

  // Sólo desliza un dedo sobre la imagen sin ampliar: con zoom, o al
  // pellizcar, el gesto es para leer el cartel y no puede cambiarlo.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const zoomed = (window.visualViewport?.scale ?? 1) > MAX_SWIPE_SCALE;
    const { clientX: x, clientY: y } = e.touches[0];
    swipeStart.current = e.touches.length === 1 && !zoomed ? { x, y } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const { clientX, clientY } = e.changedTouches[0];
    const deltaX = clientX - start.x;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD || Math.abs(deltaX) < Math.abs(clientY - start.y)) return;
    if (deltaX < 0 && hasNext) onSelectIndex(currentIndex + 1);
    else if (deltaX > 0 && hasPrev) onSelectIndex(currentIndex - 1);
  };

  const mounted = useMounted();

  if (!image || !mounted) return null;

  const downloadFilename = image.src.split("/").pop() ?? `maraghodoy-${currentIndex + 1}.webp`;

  const lightbox = (
    <div
      ref={rootRef}
      className="fixed inset-0 flex flex-col bg-black"
      style={{ zIndex: 99999 }}
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role="dialog"
      aria-modal="true"
      aria-label={t.lightboxLabel}
    >
      <div
        className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 border-b border-white/30"
        style={{ minHeight: 56, backgroundColor: "rgba(0,0,0,0.95)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-full p-2.5 text-white hover:bg-white/15 transition"
          aria-label={t.lightboxClose}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <a
          href={image.src}
          download={downloadFilename}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center justify-center rounded-full p-2.5 text-white hover:bg-white/15 transition"
          aria-label={t.lightboxDownload}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-4">
      {hasPrev && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectIndex(currentIndex - 1);
          }}
          className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white transition md:left-4"
          aria-label={t.lightboxPrev}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10">
            <path fillRule="evenodd" d="M7.72 12.53a.75.75 0 010-1.06l7.5-7.5a.75.75 0 111.06 1.06L9.31 12l6.97 6.97a.75.75 0 11-1.06 1.06l-7.5-7.5z" clipRule="evenodd" />
          </svg>
        </button>
      )}

      {hasNext && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectIndex(currentIndex + 1);
          }}
          className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white transition md:right-4"
          aria-label={t.lightboxNext}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-10 h-10">
            <path fillRule="evenodd" d="M16.28 11.47a.75.75 0 010 1.06l-7.5 7.5a.75.75 0 01-1.06-1.06L14.69 12 7.72 5.03a.75.75 0 011.06-1.06l7.5 7.5z" clipRule="evenodd" />
          </svg>
        </button>
      )}

        <div
          className="relative max-h-full w-full max-w-5xl flex items-center justify-center min-h-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Image
            // La `key` remonta el nodo y relanza el fundido en cada cambio.
            key={image.src}
            src={image.src}
            alt={image.alt}
            width={1200}
            height={1600}
            className="enter max-h-[75vh] w-auto object-contain rounded-lg"
            style={{ "--reveal-duration": "0.35s", "--reveal-ease": "ease-out" } as React.CSSProperties}
            sizes="100vw"
            loading="eager"
            fetchPriority="high"
          />
        </div>
      </div>

      <p className="shrink-0 py-2 text-center text-sm text-white/75">
        {currentIndex + 1} / {images.length}
      </p>
    </div>
  );

  return createPortal(lightbox, document.body);
}
