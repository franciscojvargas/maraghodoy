import { Space_Grotesk } from "next/font/google";

// Tiene que llamarse como la variable que lee `--font-sans` en globals.css: si
// no existe, la pila entera cae a la fuente del sistema. Va en <html> para que
// el tema de Tailwind, que se resuelve en :root, también la vea.
export const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});
