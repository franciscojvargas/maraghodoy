const GALLERY_BASE = "/images/gallery";

const MIXED_ORDER = [
  "gallery-12.webp",
  "gallery-2.webp",
  "gallery-18.webp",
  "gallery-5.webp",
  "gallery-15.webp",
  "gallery-8.webp",
  "gallery-10.webp",
  "gallery-3.webp",
  "gallery-21.webp",
  "gallery-6.webp",
  "gallery-14.webp",
  "gallery-4.webp",
  "gallery-9.webp",
  "gallery-22.webp",
  "gallery-7.webp",
  "gallery-17.webp",
  "gallery-11.webp",
  "gallery-13.webp",
  "gallery-16.webp",
  "gallery-19.webp",
  "gallery-1.webp",
  "gallery-20.webp",
] as const;

/**
 * `thumb` (640 px) es lo que pinta la rejilla; `src` (1600 px) sólo lo pide el
 * visor. El `alt` lo pone MediaSection, que es quien sabe el idioma.
 */
export const galleryImages = MIXED_ORDER.map((file) => ({
  src: `${GALLERY_BASE}/${file}`,
  thumb: `${GALLERY_BASE}/thumbs/${file}`,
})) as readonly { src: string; thumb: string }[];

export const INITIAL_GALLERY_COUNT = 6;
