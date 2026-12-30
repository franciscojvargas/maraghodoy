"use client";

import { useEffect, useRef } from "react";

/**
 * El botón Atrás cierra la capa abierta en vez de salir de la página, que es lo
 * que se espera en el móvil. Mientras el componente está montado hay una entrada
 * de más en el historial, con la misma URL: Atrás la consume y llama a `onClose`;
 * si se cierra de otra forma (aspa, Escape), se retira al desmontar.
 */
export function useBackToClose(onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    let pushed = false;
    // En diferido: StrictMode monta, desmonta y vuelve a montar en el mismo
    // tick, y un `back()` de por medio cerraría la capa recién abierta.
    const timer = setTimeout(() => {
      window.history.pushState(null, "");
      pushed = true;
    });
    const onPopState = () => {
      if (!pushed) return;
      pushed = false;
      onCloseRef.current();
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", onPopState);
      if (pushed) window.history.back();
    };
  }, []);
}
