type Props = {
  /** "01", "02"… Orden de la sección dentro del press kit. */
  index: string;
  /** Línea corta sobre el título: de qué va la sección. */
  kicker: string;
  title: string;
  /** `h1` sólo donde la sección es la página entera (/eventos). */
  as?: "h1" | "h2";
};

/** Cabecera común de las secciones: número, antetítulo y título grande. */
export default function SectionHeading({ index, kicker, title, as: Tag = "h2" }: Props) {
  return (
    <header className="mb-8 md:mb-12">
      <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-neutral-400">
        <span className="tabular-nums text-white">{index}</span>
        <span aria-hidden className="h-px w-8 bg-white/30" />
        <span>{kicker}</span>
      </p>
      <Tag className="mt-3 text-4xl font-bold tracking-tight text-white md:text-6xl">{title}</Tag>
    </header>
  );
}
