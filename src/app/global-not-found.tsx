import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { spaceGrotesk } from "./fonts";
import { siteConfig } from "@/content/site";

export const metadata: Metadata = {
  title: `404 | ${siteConfig.name}`,
};

/**
 * 404 de todo el sitio. Con un layout raíz por idioma no hay ninguno común del
 * que colgar un `not-found.tsx`, y Next lo servía dentro de un documento de
 * relleno: sin `<title>`, sin `lang` y con la fuente del sistema. Este fichero
 * es el documento entero (`experimental.globalNotFound` en next.config.mjs).
 * Va en los dos idiomas porque no se sabe en cuál llegó la visita.
 */
export default function GlobalNotFound() {
  return (
    <html lang="es" className={`dark ${spaceGrotesk.variable}`}>
      <body className="min-h-screen bg-black text-white antialiased font-sans">
        <main className="min-h-screen flex flex-col items-center justify-center text-center px-6">
          <p className="text-sm uppercase tracking-widest text-neutral-400 mb-3">404</p>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">{siteConfig.name}</h1>
          <p className="text-neutral-400 mb-8">
            Esta página no existe · <span lang="en">This page does not exist</span>
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/5 px-6 py-3 text-sm font-medium text-white hover:bg-white/10 hover:border-white/60 transition"
          >
            Volver al inicio · <span lang="en">Back home</span>
          </Link>
        </main>
      </body>
    </html>
  );
}
