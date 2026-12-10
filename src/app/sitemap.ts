import type { MetadataRoute } from "next";
import { siteConfig } from "@/content/site";

export const dynamic = "force-static";

const home = {
  es: siteConfig.url,
  en: `${siteConfig.url}/en`,
};

const events = {
  es: `${siteConfig.url}/eventos`,
  en: `${siteConfig.url}/en/events`,
};

/**
 * Sin `lastModified`: la única fecha a mano es la del build, que cambia en cada
 * despliegue aunque el contenido sea el mismo, y Google deja de fiarse del
 * campo cuando no es fiel.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteConfig.url,
      changeFrequency: "monthly",
      priority: 1,
      alternates: { languages: home },
    },
    {
      url: `${siteConfig.url}/en`,
      changeFrequency: "monthly",
      priority: 0.8,
      alternates: { languages: home },
    },
    {
      url: `${siteConfig.url}/eventos`,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: { languages: events },
    },
    {
      url: `${siteConfig.url}/en/events`,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: { languages: events },
    },
  ];
}
