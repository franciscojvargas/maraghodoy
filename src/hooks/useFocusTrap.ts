"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Encierra el foco en `ref` mientras `active`, y al soltarlo lo devuelve a
 * donde estaba.
 *
 * `outsideRef` es un control que vive fuera del contenedor pero forma parte de
 * la ronda: el botón de la cabecera que cierra el cajón. Sin él, quien navega
 * con teclado no llegaba nunca al botón de cierre. Por eso el Tab se mueve
 * siempre a mano: entre ese botón y el contenedor hay media página de por medio
 * y el orden natural se iría por ahí.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  outsideRef?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!active) return;
    const container = ref.current;
    if (!container) return;

    const previous = document.activeElement as HTMLElement | null;
    const inside = () =>
      [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
    const round = () => {
      const outside = outsideRef?.current;
      return outside ? [outside, ...inside()] : inside();
    };

    inside()[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = round();
      if (items.length === 0) return;
      e.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLElement);
      // Con el foco fuera de la ronda se entra por el primero de dentro.
      const next =
        index === -1
          ? items.indexOf(inside()[0] ?? items[0])
          : (index + (e.shiftKey ? -1 : 1) + items.length) % items.length;
      items[next].focus();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [ref, active, outsideRef]);
}
