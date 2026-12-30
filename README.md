# Mara Ghodoy — Press Kit

EPK (Electronic Press Kit): presentación, eventos, galería, vídeos, SoundCloud, technical rider y contacto. Sitio estático (Next.js App Router con `output: "export"`) con dos idiomas: `/` (español) y `/en` (inglés).

<p align="center">
  <a href="https://www.maraghodoy.com/">
    <img src="https://img.shields.io/badge/%F0%9F%8C%90_Visitar_la_web-maraghodoy.com-white?style=for-the-badge&labelColor=black" alt="Visitar maraghodoy.com" />
  </a>
</p>

## Stack

| Dependencia        | Versión   |
|--------------------|------------|
| Next.js            | 16.x       |
| React              | 19.x       |
| TypeScript         | 5.x        |
| Tailwind CSS       | 4.x        |
| Node               | 24 (`.nvmrc`) |

## Estructura

```
maraghodoy/
├── package.json
├── next.config.mjs
├── postcss.config.mjs
├── tsconfig.json
├── carteles/                 # Carteles originales de eventos (fuente, no se publica)
├── scripts/
│   ├── optimize-images.mjs   # Redimensiona/recomprime public/images (salta events/)
│   ├── optimized-images.json # Hash de lo ya optimizado: no se recomprime dos veces
│   ├── prepare-posters.mjs   # carteles/ -> public/images/events (miniatura + completo)
│   └── fetch-video-posters.mjs # Carátulas de los vídeos -> public/images/videos
├── public/
│   └── images/               # Imágenes optimizadas (hero, galería + thumbs, vídeos, venues, events)
├── src/
│   ├── app/
│   │   ├── (es)/             # Ruta / — prerenderizada en español (html lang="es")
│   │   ├── (en)/en/          # Ruta /en — prerenderizada en inglés (html lang="en")
│   │   ├── root-document.tsx # <html>/<body> + metadata compartidos por ambos layouts
│   │   ├── fonts.ts          # Space Grotesk, compartida por los layouts y la 404
│   │   ├── global-not-found.tsx # 404 de todo el sitio: documento propio, bilingüe
│   │   ├── robots.ts         # robots.txt generado en build
│   │   ├── sitemap.ts        # sitemap.xml generado en build (/ y /en)
│   │   └── globals.css
│   ├── components/
│   │   ├── HomeClient.tsx          # Punto de entrada: móvil (slider) o desktop (scroll)
│   │   ├── DesktopScrollPage.tsx   # Página desktop con secciones apiladas
│   │   ├── MediaSection.tsx        # Sesiones + vídeos + galería + copiar bio (móvil y desktop)
│   │   ├── SectionHeading.tsx      # Cabecera común de sección: número, antetítulo y título
│   │   ├── HeroActions.tsx         # Botones "Escuchar" y "Booking" del hero
│   │   ├── RiderSection.tsx        # Technical rider (móvil y desktop)
│   │   ├── ContactSection.tsx      # Contacto (móvil y desktop)
│   │   ├── EmbedFacades.tsx        # YouTube/SoundCloud click-to-load (sin iframes hasta pulsar play)
│   │   ├── MobileSectionShell.tsx  # Contenedor con scroll propio para secciones móviles
│   │   ├── VerticalSlider.tsx      # Slider vertical móvil de la presentación
│   │   └── …                       # Hero, slides, lightbox, nav, iconos
│   ├── content/              # Contenido sin CMS
│   │   ├── locales/          # es.ts, en.ts (mismas claves, tipado compartido)
│   │   ├── site.ts           # Config del sitio: URLs, redes, vídeos, sesiones
│   │   ├── gallery.ts        # Lista/orden de imágenes de la galería
│   │   └── index.ts          # navLinks, translations, tipos
│   ├── context/              # LanguageContext, SliderContext
│   └── hooks/                # useBackToClose, useIsMobile, useSectionNav, useSectionHash, useViewportHeight, useFocusTrap, useLockBodyScroll…
└── out/                      # Generado por el build estático (`output: "export"`)
```

## Decisiones técnicas

- **Responsive:** breakpoint de layout a **768px**; el header pasa a menú de hamburguesa por debajo de **850px** (`--breakpoint-nav`). Móvil: slider vertical (una sección por pantalla). Desktop: página de scroll con secciones apiladas y animaciones. Las secciones Media/Rider/Contacto son **un único componente** compartido entre ambos modos; solo cambia el contenedor. Ambos árboles van en el HTML y la media query decide cuál se ve: el primer paint ya es correcto en cada dispositivo (sin flash) y los assets son los mismos ficheros, así que no hay descarga doble. Una vez hidratado se **desmonta el que sobra** (`HomeClient`): mantener los dos vivos costaba 845 nodos de DOM en el móvil, de los que 485 eran el árbol de escritorio con sus `useScroll` e `IntersectionObserver`; ahora son 359. El desmontaje espera a `useMounted` a propósito, para que el primer render del cliente siga cuadrando con el HTML.
- **Altura del slider:** la presentación móvil no mide en `dvh`. Esa unidad la resuelve el navegador, en móvil no siempre se recalcula tras un giro de pantalla y, con el scroll bloqueado, no hay nada que fuerce el reflow que la corregiría; como el desplazamiento del slider también iba en `dvh`, el error se multiplicaba por el número de pase y dejaba un borde negro al fondo. Ahora `useViewportHeight` publica `window.innerHeight` —un número que se lee en el momento, no una unidad diferida— en la variable `--slide-h`, y de ahí salen el alto de cada pase, el encajonado de `ClientLayout` y el recorrido del slider, ya en píxeles: los tres no pueden discrepar. El `--slide-h: 100dvh` de `globals.css` es sólo el valor del primer pintado, así que el HTML prerenderizado se ve igual que antes.
- **i18n:** sin librería externa. Locales `es.ts` / `en.ts` con las mismas claves; `LanguageContext` con `t` tipado. Dos rutas estáticas indexables: `/` (español) y `/en` (inglés), con `hreflang` y canonical propios. El idioma lo decide **siempre la ruta**, nunca el navegador: si `/` se tradujera sola, quien tuviera el navegador en inglés —Googlebot incluido— vería `/` en inglés con el título y el canonical en español, y Google la trataría como un duplicado de `/en`. La preferencia (`localStorage` o, si no hay, `navigator.language`) sólo sirve para que `LanguageSuggestion` ofrezca el otro idioma con un aviso; cerrarlo cuenta como elegir el que se está viendo. El conmutador son **enlaces** (`<a href hreflang>`) a la ruta equivalente, que resuelve `localizedPath` (`/eventos` ↔ `/en/events`): la otra versión se alcanza sin JS y los rastreadores tienen un enlace interno además del `hreflang`. Con JS, el clic guarda la preferencia y navega conservando la sección (el hash), y así `<title>` y canonical son los de la página que se está viendo. Las notas de los eventos que llevan palabras traducibles van como `{ es, en }` (`localize` en `content/events.ts`).
- **Navegación:** en desktop, anclas `#presentacion`, `#eventos`, `#media`, `#rider`, `#contacto`; `/eventos` y `/en/events` son rutas propias. `useSectionNav` centraliza los tres casos de salto (home móvil, home desktop, ruta propia). En móvil, slider + nav sincronizada vía `SliderContext`, y **la sección activa vive en la URL** (`useSectionHash` la lee al montar y en `popstate`; `useSectionNav` hace `pushState` al cambiarla): así `/#rider` abre el rider en el móvil y el botón Atrás vuelve a la sección anterior en vez de salir del sitio. Los redirects de rutas sin hash viven en `vercel.json` (con `output: "export"`, Next ignora `redirects()`/`headers()` del config).
- **Eventos:** una sola lista con todo, de la fecha más reciente a la más antigua y **sin separar pasado de futuro** ni marcar nada como "próximo": nada de la página depende del día en que se generó el HTML, así que no hay que redesplegar cuando cae una fecha. La fila entera abre el cartel; la miniatura sigue siendo el botón accesible —lo que enfoca el teclado— y el `onClick` de la fila sólo amplía la diana táctil.
- **Rider:** hoja de especificaciones (`RiderSection`): panel con borde, grupos numerados y guiones finos en vez de topos. En escritorio va a dos columnas 5/7 —setup y formato suman cinco líneas, los requisitos siete— para que las dos midan lo mismo; por debajo de `md` se apilan.
- **Hero:** el titular va abajo, a tamaño de cartel, y la foto casi sin velo (el degradado sólo oscurece arriba, para la barra, y abajo, para el texto). Lleva los dos botones que busca quien abre un press kit, **Escuchar** y **Booking** (`HeroActions`): son enlaces con ancla, así que funcionan antes de hidratar, y con JS `goToSection` hace el salto correcto en slider o en scroll. Por eso Media empieza por las sesiones: "Escuchar" deja el reproductor a la vista. La sugerencia de idioma va arriba para no tapar esos botones. En escritorio el titular entra deslizando pero **sin fundido** (`.enter-solid`): es el LCP de la página —la foto, al ocupar toda la pantalla, no cuenta— y a opacidad 0 el navegador no lo da por pintado hasta que acaba la animación, con lo que el LCP iba 1,2 s por detrás del primer pintado.
- **Cabeceras de sección:** `SectionHeading` (número, antetítulo y título grande) en Eventos, Media, Rider y Contacto; dentro de Media los bloques son `h3`. En `/eventos` el título es el `h1` de la página. En escritorio la barra marca la sección a la vista (`useActiveSection` en `Nav`, un `IntersectionObserver` sobre la franja central, sin listener de scroll).
- **Copiar bio:** tarjeta del bloque «Prensa», al final de Media, que copia al portapapeles los párrafos de `principalBlocks` en el idioma de la página, que es lo que necesita quien redacta la nota o el cartel.
- **Sin librería de animación:** no hay framer-motion (eran ~42 KB gzip en cada visita). El slider móvil escribe su `transform` y lo interpola una transición CSS (`.slider-track`); el cajón del menú está siempre en el DOM, `inert` y sin `role="dialog"` mientras está cerrado, y lo abre `data-open` (`.drawer-panel`); el paralaje de la bio es una animación atada al scroll (`animation-timeline: view()`, clase `.parallax`) que corre en el compositor y, donde no hay soporte, deja la foto quieta. Ojo: la sección que la contiene usa `overflow-clip`, no `overflow-hidden` —con `hidden` sería contenedor de scroll y el paralaje no avanzaría—.
- **Galería:** lista en `content/gallery.ts`; 6 imágenes iniciales + "Mostrar más". La rejilla pinta miniaturas de 640 px (`gallery/thumbs/`, las genera `images:optimize`) y el original de 1600 px sólo lo pide el visor. Los fondos de la bio son fotos de la galería servidas desde su misma URL: no hay copias `press-N.webp` que el navegador bajara dos veces. Lightbox con portal, cerrar/descargar, navegación por teclado, swipe táctil y preload de las imágenes adyacentes. **Atrás lo cierra** en vez de salir de la página (`useBackToClose` añade una entrada al historial mientras está abierto y la retira al cerrar), y con zoom o dos dedos el swipe no actúa: ahí el gesto es para leer el cartel.
- **Scroll lock:** hook único `useLockBodyScroll` con contador de bloqueos (menú, lightbox, slider y secciones móviles comparten la lógica sin pisarse).
- **Rendimiento:** imágenes preoptimizadas con `scripts/optimize-images.mjs` (máx 1600px, hero 2400px, webp q80; los logos de salas van en webp de 600px). El script es idempotente: anota el hash de cada fichero procesado en `scripts/optimized-images.json` y sólo toca lo nuevo o cambiado, porque recomprimir un webp ya comprimido casi siempre pesa menos —se aceptaría— y degrada la foto en cada pasada. Los embeds de YouTube/SoundCloud son facades (`EmbedFacades.tsx`) y las carátulas de los vídeos se sirven desde el propio dominio (`npm run videos:posters`): ni una petición a terceros hasta pulsar play, y el CSP ya no abre `i.ytimg.com`. Secciones pesadas con `next/dynamic`; `preload` y `fetchPriority="high"` en el hero. Export estático (`output: "export"`) desplegado en Vercel. Caché vía cabeceras en `vercel.json`: `immutable` de un año sólo en `/_next/static`, cuyos nombres llevan hash; `/images` va con un día más `stale-while-revalidate`, porque sus ficheros se reescriben con el mismo nombre y un `immutable` dejaría la foto vieja un año a quien ya hubiera entrado.
- **Animaciones de entrada:** CSS (`reveal-in` en `globals.css`), no framer. `.enter` para lo que entra al cargar (cabecera, hero) y `AnimatedSection` para lo que entra al llegar al viewport, que sólo decide *cuándo* con el atributo `data-inview`. El HTML prerenderizado no trae nada a opacidad 0: sin JS, o mientras hidrata, la página se ve entera. Al hidratar sólo se ocultan los bloques que siguen por debajo de la pantalla; lo que ya está a la vista no se toca, y lo que se monta después (las secciones del móvil) nace oculto y entra al aparecer.
- **Accesibilidad:** `prefers-reduced-motion` desactiva entradas, paralaje, zoom del hero, la flecha del hero y las transiciones del slider y del cajón (todo es CSS); focus trap (`useFocusTrap`) en menú móvil y lightbox; Escape cierra ambos; `aria-current` en la navegación móvil. El anillo de foco es una única regla `:focus-visible` en `globals.css` para todo lo interactivo; va en `@layer base` porque fuera de capas ganaba a las utilidades y su `border-radius` dejaba cuadrado cada botón `rounded-full` al enfocarlo. Los `aria-label` y los `alt` de la galería salen del locale; los carteles se anuncian con fiesta, sala y fecha (`posterLabel`), porque sólo con la sala se llamaban todos igual. El slider de la presentación también se maneja con flechas, y **sólo el pase a la vista admite foco** (los demás van `inert`): si el foco entrara en otro, el navegador desplazaría el contenedor para enseñarlo y el slider, que sólo sabe de su `transform`, quedaría descuadrado. El cajón no lleva `aria-modal` —escondería la cabecera, donde está su botón de cierre—: lo que se aparta es el fondo, que queda `inert` mientras está abierto, y el botón de cierre entra en la ronda de foco.
- **SEO:** `siteConfig.url` es `https://www.maraghodoy.com`, el host que sirve Vercel (sin `www` redirige ahí): canonical, hreflang, sitemap y JSON-LD tienen que ir con él o apuntan a una redirección. Metadata OG + Twitter card (imagen dedicada 1200×630 en `public/images/og.jpg`, regenerable con el script de imágenes) en la home **y en las rutas de eventos** (`buildEventsMetadata`, que antes heredaban el OG de la portada); JSON-LD (`schema.org/Person` en la home, `MusicEvent` + `BreadcrumbList` en eventos); `hreflang`/canonical por ruta, también en las entradas de eventos del sitemap; `robots.txt` y `sitemap.xml` generados en build (el sitemap sin `lastModified`: la única fecha a mano es la del build, que cambia aunque el contenido no). El `sameAs` del JSON-LD sólo lleva perfiles: `socials.youtube` es un vídeo en el canal de otro y se queda fuera. La 404 es `src/app/global-not-found.tsx` (`experimental.globalNotFound`): con un layout raíz por idioma no hay ninguno común, y un `not-found.tsx` salía sin `<title>`, sin `lang` y con la fuente del sistema.
- **Seguridad:** sitio estático, sin formularios, sin servidor y sin nada que venga del visitante salvo el hash de la URL y la preferencia de idioma, que sólo se comparan contra listas cerradas (un hash mal formado, `/#%`, cae en la presentación; antes lanzaba `URIError` y tiraba la página en el móvil). Cabeceras en `vercel.json`: CSP con todo a `'self'` más los dos reproductores en `frame-src`, HSTS, `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy` y `Permissions-Policy`. El `'unsafe-inline'` de `script-src` es obligado —el export estático de Next arranca con scripts en línea y sin servidor no hay nonce posible—. El JSON-LD se escribe con `JsonLd`, que escapa `<`: un nombre con `</script>` no puede cerrar la etiqueta. En CI las acciones van fijadas por SHA, el token es de sólo lectura y no se guarda en `.git/config`; `.npmrc` lleva `ignore-scripts`, así que ningún paquete ejecuta nada al instalarse. Dependabot semanal, CodeQL y secret scanning con bloqueo de push en GitHub.
- **Analítica:** `@vercel/speed-insights` (Core Web Vitals) y `@vercel/analytics` (visitas). En producción los dos sirven su script desde el propio dominio (`/_vercel/insights/script.js`, `/_vercel/speed-insights/script.js`) y mandan las señales a la misma ruta, así que entran en el `script-src 'self'` / `connect-src 'self'` del CSP sin tener que abrir un host de terceros. El `va.vercel-scripts.com` que aparece en el bundle es la variante de depuración y sólo se usa fuera de producción.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`): `npm audit` + `lint` + `typecheck` + `build` + e2e en cada push a `main` y en cada PR, con la versión de Node de `.nvmrc`. `next-env.d.ts` no se versiona (lo reescribe cada `dev`/`build` con rutas distintas); `npm run typecheck` lo regenera con `next typegen` antes de llamar a `tsc`.
- **Pie:** el año va con `suppressHydrationWarning`. El HTML lleva el del build y el cliente calcula el suyo: sin eso, desde el 1 de enero y hasta el siguiente despliegue React daba error de hidratación.
- **E2E:** `npm run test:e2e` (tras `npm run build`) lanza `e2e/smoke.mjs`: 122 checks contra el export servido con Chrome headless, sin esperas fijas —cada paso espera a su condición (`eventually`)— (prerender por idioma, canonical en `www`, nada oculto hasta hidratar, tipografía aplicada, entradas que terminan visibles, facades, lightbox, orden del listado de eventos y nombre de la fiesta en el JSON-LD, fila clicable, conmutador de idioma en rutas propias, `/` en español con navegador en inglés y sugerencia de `/en`, email entero y cabecera con fondo en `/eventos` en móvil, enlaces profundos, botón Atrás y scroll que no pasa de una sección a otra en móvil; además: cero peticiones a terceros y cero 404, miniaturas en la rejilla y original en el visor, scroll-spy, botones del hero, copiar bio, paralaje, pases exactos del slider al deslizar y al cambiar el alto, cajón inerte y foco, página legible sin JS, movimiento reducido y franja de tablet; y los arreglos de accesibilidad y robustez: tabular no descuadra el slider, anillo de foco que no deforma, botón de cierre del cajón alcanzable, conmutador de idioma como enlace también sin JS, 404 con documento propio, notas de eventos traducidas, hidratación limpia tras un cambio de año, JSON-LD válido y escapado, hash mal formado y titular del hero sin fundido). Requiere Chrome local (`CHROME_PATH` para otra ruta).

## Comandos

| Comando                   | Descripción |
|---------------------------|-------------|
| `npm install`             | Instalar dependencias |
| `npm run dev`             | Servidor de desarrollo con Turbopack |
| `npm run build`           | Build de producción + export estático en `out/` |
| `npm run start`           | Servir el build de producción |
| `npm run lint`            | Ejecutar ESLint |
| `npm run typecheck`       | Generar los tipos de rutas (`next typegen`) y comprobar con `tsc --noEmit` |
| `npm run images:optimize` | Optimizar las imágenes de `public/images` (ejecutar al añadir fotos nuevas) |
| `npm run posters:prepare` | Generar los derivados de `carteles/` en `public/images/events` |
| `npm run videos:posters`  | Bajar las carátulas de los vídeos a `public/images/videos` (ejecutar al añadir un vídeo) |
| `npm run test:e2e`        | Smoke test e2e contra `out/` con Chrome headless (requiere build previo) |

## Desarrollo local

```bash
npm install
npm run dev
```

Para probar el mismo resultado que en producción:

```bash
npm run build
npx serve out
```

## Añadir contenido

- **Fotos de galería:** copiar el `.webp` a `public/images/gallery/`, ejecutar `npm run images:optimize` (optimiza y genera la miniatura en `gallery/thumbs/`) y añadir el nombre a `MIXED_ORDER` en `src/content/gallery.ts`.
- **Vídeos:** añadir `{ id, titleKey }` a `videos` en `src/content/site.ts` (con la clave de título en ambos locales) y ejecutar `npm run videos:posters`.
- **Sesiones SoundCloud:** añadir `{ url, title }` a `soundcloudSessions` en `src/content/site.ts`.
- **Textos:** editar `src/content/locales/es.ts` y `en.ts` (deben mantener las mismas claves).
- **Eventos:** añadir un bloque a `events` en `src/content/events.ts`. El orden del array da igual: la lista se ordena sola por fecha. `party` es el nombre de la fiesta o ciclo tal como sale en el cartel ("Helion", "CRVX"): se pinta en la ficha y da nombre al `MusicEvent` del JSON-LD ("Helion · Cosmos Club"); `note` queda para el resto del contexto (b2b, duración…); si lleva palabras que se traducen, va como `{ es: "…", en: "…" }`. El campo `url` es opcional y, si está, pinta un botón de entradas en la ficha y va al JSON-LD. El `lineup` es el resto del cartel sin Mara; se pinta en la ficha y va como `performer` en el JSON-LD, que es lo que asocia a cada artista con ella en Google.
- **Resident Advisor:** pegar la URL del perfil de artista en `socials.residentAdvisor` (`src/content/site.ts`). Vacía no se pinta en ningún sitio; con URL aparece sola en el cajón del menú, en el pie y en el `sameAs` del JSON-LD.
- **Carteles:** dejar el original en `carteles/` con el mismo nombre que el `poster` del evento y ejecutar `npm run posters:prepare`. Genera la miniatura 4:5 y el cartel completo del visor; es idempotente, sólo procesa lo que ha cambiado.
