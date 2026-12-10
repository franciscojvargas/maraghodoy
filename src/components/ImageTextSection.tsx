import Image from "next/image";
import RevealText from "./RevealText";
import { SlideIn } from "./AnimatedSection";

type Props = {
  src: string;
  alt: string;
  children: React.ReactNode;
  extraAbove?: React.ReactNode;
  extraBelow?: React.ReactNode;
};

export default function ImageTextSection({ src, alt, children, extraAbove, extraBelow }: Props) {
  return (
    // `overflow-clip` y no `overflow-hidden`: con `hidden` la sección sería un
    // contenedor de scroll, el paralaje se mediría contra ella —que no se
    // mueve— y la foto se quedaría clavada a mitad de recorrido.
    <section className="relative min-h-[75vh] flex items-center justify-center overflow-clip">
      {/* El paralaje es CSS (`.parallax` en globals.css), atado al scroll. */}
      <div className="parallax absolute inset-0 z-0">
        <Image src={src} alt={alt} fill className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/55 to-black/35" />
      </div>

      {/* Sólo desliza: el texto entra con el revelado por palabras, y si además
          se fundiera el contenedor entero las dos animaciones se solaparían y no
          se percibiría ninguna. */}
      <SlideIn className="relative z-10 px-6 max-w-2xl text-center">
        {extraAbove}
        {typeof children === "string" ? (
          <RevealText
            text={children}
            className="text-lg md:text-xl text-neutral-100 leading-relaxed drop-shadow-lg space-y-2"
          />
        ) : (
          <p className="text-lg md:text-xl text-neutral-100 leading-relaxed drop-shadow-lg">
            {children}
          </p>
        )}
        {extraBelow}
      </SlideIn>
    </section>
  );
}
