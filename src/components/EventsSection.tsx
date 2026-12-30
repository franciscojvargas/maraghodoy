"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { localize, orderedEvents, posterFull, posterThumb, type EventItem } from "@/content/events";
import type { Lang } from "@/content";
import { AppleReveal } from "./AnimatedSection";
import { ImageLightbox } from "./ImageLightbox";
import SectionHeading from "./SectionHeading";
import SectionJump from "./SectionJump";

const TEASER_COUNT = 5;

const seeAllClass =
  "items-center gap-2 rounded-full border border-white/40 bg-white/5 px-5 py-2.5 text-sm font-medium text-white transition hover:border-white/60 hover:bg-white/10";

// Obligatorio: sin zona fija, prerender (UTC) y navegador dan días distintos
// para un bolo de madrugada. Cada evento usa la suya para que la fecha coincida
// con la del cartel, no con la hora peninsular.
const DEFAULT_TIME_ZONE = "Europe/Madrid";

function makeFormatters(lang: string) {
  const cache = new Map<string, Intl.DateTimeFormat>();
  return (timeZone = DEFAULT_TIME_ZONE) => {
    let formatter = cache.get(timeZone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(lang === "es" ? "es-ES" : "en-GB", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone,
      });
      cache.set(timeZone, formatter);
    }
    return formatter;
  };
}

const withoutAccents = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Sin tildes, para que "Los Ángeles" y "Los Angeles" cuenten como la misma. */
function contextLine(event: EventItem, lang: Lang) {
  const city =
    withoutAccents(event.venue) === withoutAccents(event.city) ? null : event.city;
  const note = event.note ? localize(event.note, lang) : null;
  return [city, event.party, note].filter(Boolean).join(" · ");
}

/**
 * Nombre del cartel para el lector de pantalla. Lleva fiesta y fecha: sólo con
 * la sala, los de Cosmos Club o Pandora se anunciaban todos igual.
 */
function posterLabel(event: EventItem, formatter: Intl.DateTimeFormat, prefix: string) {
  const name = [event.party, event.venue, event.city].filter(Boolean).join(" · ");
  return `${prefix}: ${name}, ${formatter.format(new Date(event.date))}`;
}

function dayAndMonth(formatter: Intl.DateTimeFormat, iso: string) {
  const parts = formatter.formatToParts(new Date(iso));
  return {
    day: parts.find((p) => p.type === "day")?.value ?? "",
    month: parts.find((p) => p.type === "month")?.value ?? "",
  };
}

function EventRow({
  event,
  lang,
  formatter,
  linkLabel,
  posterPrefix,
  onOpenPoster,
}: {
  event: EventItem;
  lang: Lang;
  formatter: Intl.DateTimeFormat;
  linkLabel: string;
  posterPrefix: string;
  onOpenPoster?: () => void;
}) {
  const { day, month } = dayAndMonth(formatter, event.date);
  const context = contextLine(event, lang);

  // La miniatura sigue siendo el botón accesible; el `onClick` de la fila sólo
  // amplía la diana táctil.
  return (
    <li
      onClick={onOpenPoster}
      className={`flex items-center gap-4 py-4 sm:gap-6 sm:py-5 ${
        onOpenPoster ? "cursor-pointer transition-colors hover:bg-white/[0.04]" : ""
      }`}
    >
      <div className="relative w-16 shrink-0 overflow-hidden rounded-lg aspect-[4/5] sm:w-20 lg:w-24">
        {event.poster ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPoster?.();
            }}
            aria-label={posterLabel(event, formatter, posterPrefix)}
            className="group relative block h-full w-full rounded-lg"
          >
            <Image
              src={posterThumb(event.poster)}
              alt=""
              fill
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              sizes="(max-width: 640px) 64px, (max-width: 1024px) 80px, 96px"
            />
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-white/10 bg-white/5">
            <span className="text-xl font-semibold leading-none text-white">{day}</span>
            <span className="mt-1 text-[10px] uppercase tracking-wider text-neutral-400">
              {month}
            </span>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-6">
        <time
          dateTime={event.date}
          className="block text-xs uppercase tracking-widest text-neutral-400 sm:w-44 sm:shrink-0"
        >
          {formatter.format(new Date(event.date))}
        </time>
        <div className="min-w-0">
          <p className="mt-1 font-medium text-white sm:mt-0">{event.venue}</p>
          {context && <p className="text-sm text-neutral-400">{context}</p>}
          {event.lineup && (
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              {event.lineup.join(" · ")}
            </p>
          )}
          {event.url && (
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/5 px-3 py-1 text-xs font-medium text-white transition hover:border-white/60 hover:bg-white/10"
            >
              {linkLabel}
              <span aria-hidden>↗</span>
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

export default function EventsSection({
  variant = "full",
}: {
  variant?: "teaser" | "full";
}) {
  const { t, lang } = useLanguage();
  const [posterIndex, setPosterIndex] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  const formatterFor = useMemo(() => makeFormatters(lang), [lang]);

  // En escritorio "ver todos" despliega aquí: saltar a /eventos rompería el
  // scroll continuo. En móvil, que navega por secciones, sí se enlaza la página.
  const showAll = variant === "full" || expanded;
  const list = showAll ? orderedEvents : orderedEvents.slice(0, TEASER_COUNT);
  const showSeeAll = variant === "teaser" && orderedEvents.length > TEASER_COUNT;

  const posters = useMemo(
    () =>
      list
        .filter((event) => event.poster)
        .map((event) => ({
          src: posterFull(event.poster!),
          alt: posterLabel(event, formatterFor(event.timeZone), t.eventsPoster),
        })),
    [list, formatterFor, t]
  );

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-16">
      {/* Sólo el encabezado: sobre la lista entera el disparo por intersección
          falla en móvil y la capa de composición sale carísima. */}
      <AppleReveal delay={0}>
        <SectionHeading
          index="01"
          kicker={t.eventsKicker}
          title={t.eventsTitle}
          as={variant === "full" ? "h1" : "h2"}
        />
      </AppleReveal>

      {list.length === 0 ? (
        <p className="text-neutral-400">{t.eventsEmpty}</p>
      ) : (
        <ul className="divide-y divide-white/10 border-y border-white/10">
          {list.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              lang={lang}
              formatter={formatterFor(event.timeZone)}
              linkLabel={t.eventsLink}
              posterPrefix={t.eventsPoster}
              onOpenPoster={
                event.poster
                  ? () =>
                      setPosterIndex(
                        posters.findIndex((p) => p.src === posterFull(event.poster!))
                      )
                  : undefined
              }
            />
          ))}
        </ul>
      )}

      {posterIndex !== null && posterIndex >= 0 && (
        <ImageLightbox
          images={posters}
          currentIndex={posterIndex}
          onClose={() => setPosterIndex(null)}
          onSelectIndex={setPosterIndex}
        />
      )}

      {showSeeAll && (
        <div className="mt-6 flex justify-center">
          <Link
            href={lang === "en" ? "/en/events" : "/eventos"}
            className={`inline-flex md:hidden ${seeAllClass}`}
          >
            {t.eventsSeeAll}
          </Link>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className={`hidden md:inline-flex ${seeAllClass}`}
          >
            {expanded ? t.eventsSeeLess : t.eventsSeeAll}
          </button>
        </div>
      )}

      <SectionJump />
    </section>
  );
}
