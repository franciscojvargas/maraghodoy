"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/content/site";
import { useLanguage } from "@/context/LanguageContext";
import { galleryImages, INITIAL_GALLERY_COUNT } from "@/content/gallery";
import Image from "next/image";
import { AppleReveal, AppleStagger } from "./AnimatedSection";
import { IconSoundCloud, IconYouTube } from "./SocialIcons";
import { ImageLightbox } from "./ImageLightbox";
import { PdfIcon, DownloadArrowIcon } from "./DownloadIcons";
import { YouTubeFacade, SoundCloudFacade } from "./EmbedFacades";
import SectionHeading from "./SectionHeading";
import SectionJump from "./SectionJump";

const subheadingClass = "mb-5 text-xl font-semibold text-white md:text-2xl";

// El realce va por CSS (`.card-lift`): un `whileHover` de framer en un enlace
// costaba la librería entera para un `transform`.
const cardClass =
  "card-lift group flex w-full items-center gap-4 rounded-2xl border border-white/20 bg-white/5 p-5 text-left hover:border-white/30 hover:bg-white/10";
const cardIconClass =
  "flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/10 transition-colors group-hover:bg-white/15";
const cardLabelClass = "mb-0.5 block text-xs font-medium uppercase tracking-wider text-neutral-400";

function GalleryThumb({
  src,
  alt,
  onOpen,
}: {
  src: string;
  alt: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative aspect-[3/4] w-full rounded-lg md:rounded-xl overflow-hidden group text-left"
    >
      <Image
        src={src}
        alt={alt}
        fill
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        sizes="(max-width: 768px) 50vw, 33vw"
      />
    </button>
  );
}

const BioIcon = ({ done }: { done: boolean }) =>
  done ? (
    <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden>
      <path d="M5 6h14M5 10h14M5 14h9M5 18h6" strokeLinecap="round" />
    </svg>
  );

/**
 * Quien escribe la nota o el cartel necesita la bio como texto, no como
 * captura. Copia los mismos párrafos que se ven en la presentación, en el
 * idioma de la página.
 */
function CopyBioCard() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(t.principalBlocks.join("\n\n"));
      setCopied(true);
    } catch {
      // Sin permiso de portapapeles la bio sigue a la vista en la presentación.
    }
  };

  return (
    <button type="button" onClick={copy} className={cardClass}>
      <span className={`${cardIconClass} text-white`}>
        <BioIcon done={copied} />
      </span>
      <span className="min-w-0">
        <span className={cardLabelClass}>{t.bioCopyLabel}</span>
        <span className="block font-medium text-white" aria-live="polite">
          {copied ? t.bioCopied : t.bioCopySubtitle}
        </span>
      </span>
    </button>
  );
}

export default function MediaSection() {
  const { t } = useLanguage();
  const [galleryExpanded, setGalleryExpanded] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const initialImages = galleryImages.slice(0, INITIAL_GALLERY_COUNT);
  const moreImages = galleryImages.slice(INITIAL_GALLERY_COUNT);
  const hasMore = galleryImages.length > INITIAL_GALLERY_COUNT;

  return (
    <section className="px-4 sm:px-6 py-8 md:py-16 max-w-5xl mx-auto">
      <AppleReveal delay={0}>
        <SectionHeading index="02" kicker={t.mediaKicker} title={t.navMedia} />
      </AppleReveal>

      {/* Lo primero, el sonido: es lo que viene a comprobar quien contrata. */}
      <AppleReveal delay={0.06}>
        <h3 className={subheadingClass}>{t.sessionsTitle}</h3>
        <div className="space-y-4 mb-4">
          {siteConfig.soundcloudSessions.map(({ url, title }) => (
            <div key={url} className="rounded-lg md:rounded-xl overflow-hidden bg-neutral-900/80 ring-1 ring-neutral-800/50">
              <SoundCloudFacade url={url} title={title} />
            </div>
          ))}
        </div>
        <a
          href={siteConfig.socials.soundcloud}
          target="_blank"
          rel="noopener noreferrer"
          className={cardClass}
        >
          <span className={`${cardIconClass} text-[#ff5500]`}>
            <IconSoundCloud className="w-8 h-8" />
          </span>
          <span className="min-w-0">
            <span className={cardLabelClass}>{t.soundcloudLabel}</span>
            <span className="block text-white font-medium">{t.soundcloudButtonSubtitle}</span>
          </span>
        </a>
      </AppleReveal>

      <div className="mt-12 md:mt-16">
        <AppleReveal delay={0}>
          <h3 className={subheadingClass}>{t.videosTitle}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
            {siteConfig.videos.map(({ id, titleKey }) => (
              <div key={id} className="group">
                <div className="relative aspect-video rounded-lg md:rounded-xl overflow-hidden bg-neutral-900 shadow-xl ring-1 ring-neutral-800/50 transition duration-300 group-hover:ring-neutral-600/50">
                  <YouTubeFacade id={id} title={`Mara Ghodoy - ${t[titleKey]}`} />
                </div>
                <p className="mt-3 text-white font-medium">{t[titleKey]}</p>
                <a
                  href={`https://youtu.be/${id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white transition underline"
                >
                  <IconYouTube className="w-4 h-4" />
                  {t.openYouTube}
                </a>
              </div>
            ))}
          </div>
        </AppleReveal>
      </div>

      <div className="mt-12 md:mt-16">
        <AppleReveal delay={0}>
          <h3 className={subheadingClass}>{t.imagesTitle}</h3>
          <AppleStagger className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4" staggerDelay={0.07}>
            {initialImages.map(({ src, thumb, alt }, i) => (
              <GalleryThumb key={src} src={thumb} alt={alt} onOpen={() => setLightboxIndex(i)} />
            ))}
          </AppleStagger>
          {galleryExpanded && (
            <div
              className="enter grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4 mt-2 md:mt-4"
              style={{ "--reveal-duration": "0.4s", "--reveal-ease": "ease-out" } as React.CSSProperties}
            >
              {moreImages.map(({ src, thumb, alt }, i) => (
                <GalleryThumb
                  key={src}
                  src={thumb}
                  alt={alt}
                  onOpen={() => setLightboxIndex(INITIAL_GALLERY_COUNT + i)}
                />
              ))}
            </div>
          )}
          {lightboxIndex !== null && (
            <ImageLightbox
              images={galleryImages}
              currentIndex={lightboxIndex}
              onClose={() => setLightboxIndex(null)}
              onSelectIndex={setLightboxIndex}
            />
          )}
          {hasMore && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setGalleryExpanded((e) => !e)}
                aria-expanded={galleryExpanded}
                className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 hover:border-white/60 transition"
              >
                {galleryExpanded ? t.showLessGallery : t.showMoreGallery}
              </button>
            </div>
          )}
        </AppleReveal>
      </div>

      <div className="mt-12 md:mt-16">
        <AppleReveal delay={0.05}>
          <h3 className={subheadingClass}>{t.downloadSectionTitle}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <a
              href={siteConfig.downloads.pressKitPdf}
              target="_blank"
              rel="noopener noreferrer"
              className={cardClass}
            >
              <span className={`${cardIconClass} text-white`}>
                <PdfIcon className="w-8 h-8" />
              </span>
              <span className="min-w-0">
                <span className={cardLabelClass}>{t.downloadPressKitPdf}</span>
                <span className="block text-white font-medium">{t.downloadPressKitSubtitle}</span>
              </span>
            </a>
            <a
              href={siteConfig.downloads.mediaFolder}
              target="_blank"
              rel="noopener noreferrer"
              className={cardClass}
            >
              <span className={`${cardIconClass} text-white`}>
                <DownloadArrowIcon className="w-8 h-8" />
              </span>
              <span className="min-w-0">
                <span className={cardLabelClass}>Google Drive</span>
                <span className="block text-white font-medium">{t.downloadMediaFolderSubtitle}</span>
              </span>
            </a>
            <CopyBioCard />
          </div>
        </AppleReveal>
      </div>

      <SectionJump />
    </section>
  );
}
