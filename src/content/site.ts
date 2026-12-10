/**
 * Fondos de la bio. Son fotos de la galería y se sirven desde su misma URL: con
 * copias aparte (los antiguos press-N.webp) el navegador bajaba dos veces los
 * mismos bytes en cuanto se abría la galería.
 */
export const principalImages = [
  "/images/gallery/gallery-11.webp",
  "/images/gallery/gallery-10.webp",
  "/images/gallery/gallery-5.webp",
  "/images/gallery/gallery-15.webp",
  "/images/gallery/gallery-12.webp",
] as const;

/** Carátula local de un vídeo; la genera `npm run videos:posters`. */
export const videoPoster = (id: string) => `/images/videos/${id}.webp`;

export const siteConfig = {
  name: "Mara Ghodoy",
  title: "Mara Ghodoy | DJ & Producer — Hardgroove & Hypnotic Techno",
  description: {
    es: "Press kit oficial de Mara Ghodoy, DJ y productora de techno (hardgroove e hypnotic techno). Sesiones, vídeos, fotos de prensa, technical rider y contacto de booking. Residente en Cosmos Club, Sevilla.",
    en: "Official press kit of DJ and producer Mara Ghodoy. Hardgroove & hypnotic techno. Music, videos, press photos, technical rider and booking contact. Resident at Cosmos Club, Seville.",
  },
  /**
   * El host que sirve Vercel. Sin `www` redirige aquí, así que canonical,
   * hreflang, sitemap y JSON-LD tienen que ir con él o apuntan a una redirección.
   */
  url: "https://www.maraghodoy.com",
  email: "booking@maraghodoy.com",
  socials: {
    instagram: "https://instagram.com/maraghodoy",
    soundcloud: "https://soundcloud.com/mara-ghodoy",
    youtube: "https://youtu.be/vWLnck3Br4k",
    tiktok: "https://www.tiktok.com/@maraghodoy",
    /** Vacío no se pinta. `as string` porque `as const` lo fijaría a "". */
    residentAdvisor: "" as string,
  },
  videos: [
    { id: "vWLnck3Br4k", titleKey: "videoElectrolunch" },
    { id: "MSB1qcutY_M", titleKey: "videoRastroLive" },
  ],
  soundcloudSessions: [
    {
      url: "https://soundcloud.com/mara-ghodoy/electrolunch-07-04-2026-parque",
      title: "Electrolunch (07/04/2026)",
    },
  ],
  downloads: {
    pressKitPdf: "https://drive.google.com/drive/folders/1hBNHAowXAhwakbR0eZweSXjTt4NhztuP?usp=sharing",
    mediaFolder: "https://drive.google.com/drive/folders/1hBNHAowXAhwakbR0eZweSXjTt4NhztuP?usp=sharing",
  },
} as const;

/** Nodo canónico del artista. Los MusicEvent lo referencian en vez de duplicarlo. */
export const PERSON_ID = `${siteConfig.url}/#person`;
