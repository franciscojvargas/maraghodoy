import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const CHROME =
  process.env.CHROME_PATH ??
  (process.platform === "win32"
    ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
    : "/usr/bin/google-chrome");

let failures = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

/**
 * Espera a que `fn` dé algo cierto y lo devuelve; si no llega a tiempo, devuelve
 * lo último que dio. Sustituye a las esperas fijas: se sigue en cuanto se
 * cumple la condición, y sólo se agota el plazo cuando de verdad falla.
 */
async function eventually(fn, { timeout = 6000, interval = 50 } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    let value;
    try {
      value = await fn();
    } catch {
      // Una navegación a medias tira el evaluate: se reintenta.
      value = false;
    }
    if (value || Date.now() > deadline) return value;
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

/** El cajón se monta en un portal al hidratar: si está, la página ya responde. */
const hydrated = (page) => page.waitForSelector(".drawer-panel", { state: "attached" });

/** Dos fotogramas: lo justo para que el navegador aplique estilos y observadores. */
const frames = (page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Arriba del todo y en seco: `html` tiene scroll suave y tardaría en llegar. */
const toTop = async (page) => {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForFunction(() => window.scrollY === 0);
};

/** Espera a que termine un scroll suave: seis fotogramas seguidos sin moverse. */
const scrollSettled = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
          if (window.scrollY === last) {
            if (++still >= 6) return resolve();
          } else {
            still = 0;
            last = window.scrollY;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      })
  );

// Con el puerto ocupado las pruebas irían contra el servidor de otro.
if (await fetch(BASE).then(() => true, () => false)) {
  console.error(`El puerto ${PORT} ya está en uso: cierra ese servidor y repite.`);
  process.exit(1);
}

// Directo con node y no con `npx`: npx no pasa la señal a su hijo, y al acabar
// quedaba un `serve` huérfano por cada ejecución.
const SERVE = fileURLToPath(new URL("../node_modules/serve/build/main.js", import.meta.url));
const server = spawn(process.execPath, [SERVE, "out", "-l", String(PORT)], { stdio: "ignore" });
// En `exit` y no en un `finally`: cubre también que el servidor no llegue a arrancar.
process.on("exit", () => server.kill());
await new Promise((resolve, reject) => {
  const started = Date.now();
  const poll = async () => {
    try {
      await fetch(BASE);
      resolve();
    } catch {
      if (Date.now() - started > 15000) reject(new Error("serve no arrancó"));
      else setTimeout(poll, 300);
    }
  };
  poll();
});

try {
  const rawEs = await (await fetch(`${BASE}/`)).text();
  const rawEn = await (await fetch(`${BASE}/en`)).text();
  /**
   * Hosts de todas las URL absolutas que cita un HTML. Se compara el host
   * exacto y no un trozo de texto: "drive.google.com" también es subcadena de
   * "drive.google.com.otra.cosa".
   */
  const hostsIn = (html) =>
    new Set(
      [...html.matchAll(/https?:\/\/[^\s"'<>\\]+/g)].flatMap((m) => {
        try {
          return [new URL(m[0]).hostname];
        } catch {
          return [];
        }
      })
    );
  // La bio va partida en un <span> por palabra para el revelado, así que hay que
  // comparar sobre el texto sin etiquetas, no sobre el HTML crudo. Se recorre
  // carácter a carácter y no con un `replace(/<[^>]+>/g, "")`: de una sola
  // pasada, "<scr<b>ipt>" dejaría otra etiqueta; así no sobrevive ningún "<".
  const plano = (html) => {
    let text = "";
    let inTag = false;
    for (const ch of html) {
      if (ch === "<") inTag = true;
      else if (ch === ">") inTag = false;
      else if (!inTag) text += ch;
    }
    return text.replace(/\s+/g, " ");
  };
  const bioEs = plano(rawEs);
  const bioEn = plano(rawEn);

  check("/ prerender español", bioEs.includes("hardgroove y el hypnotic"));
  check(
    "bio completa en el HTML prerenderizado",
    ["precisión rítmica", "residente en Cosmos Club", "Grace Dahl"].every((f) =>
      bioEs.includes(f)
    )
  );
  check("/ html lang es", rawEs.includes('<html lang="es"'));
  check("/en prerender inglés", bioEn.includes("rooted in hardgroove"));
  check("/en html lang en", rawEn.includes('<html lang="en"'));
  check(
    "hreflang presente",
    rawEs.includes('<link rel="alternate" hrefLang="en" href="https://www.maraghodoy.com/en"/>')
  );
  check("JSON-LD presente", rawEs.includes('"@type":"Person"'));
  check("robots.txt", (await fetch(`${BASE}/robots.txt`)).ok);
  const sitemapXml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check("sitemap.xml con hreflang", sitemapXml.includes('hreflang="en"'));
  check("sitemap.xml sin la fecha del build", !sitemapXml.includes("<lastmod>"));
  check("og.jpg", (await fetch(`${BASE}/images/og.jpg`)).ok);
  check("hreflang x-default", rawEs.includes('<link rel="alternate" hrefLang="x-default"'));
  // El conmutador de idioma son enlaces: la otra versión se alcanza sin JS.
  check(
    "conmutador de idioma: enlaces en el HTML",
    /<a href="\/en" hrefLang="en"/.test(rawEs) && /<a href="\/" hrefLang="es"/.test(rawEn)
  );
  // `sameAs` sólo lleva perfiles: el vídeo de YouTube es del canal de otro.
  const sameAs = JSON.parse(rawEs.match(/"sameAs":(\[[^\]]*\])/)?.[1] ?? "[]");
  const sameAsHosts = new Set(sameAs.map((url) => new URL(url).hostname));
  check(
    "JSON-LD: sameAs sin el vídeo de YouTube",
    sameAsHosts.has("instagram.com") && !sameAsHosts.has("youtu.be") && !sameAsHosts.has("www.youtube.com"),
    [...sameAsHosts].join(", ")
  );
  check("sin enlaces a Google Drive", !hostsIn(rawEs).has("drive.google.com") && !hostsIn(rawEn).has("drive.google.com"));
  // El host que sirve Vercel es www: sin él, canonical y hreflang apuntan a una redirección.
  check(
    "canonical en el host www",
    rawEs.includes('<link rel="canonical" href="https://www.maraghodoy.com"') &&
      rawEn.includes('<link rel="canonical" href="https://www.maraghodoy.com/en"')
  );
  // Nada prerenderizado a opacidad 0: sin JS, o hasta que hidrata, se tiene que ver.
  const ocultos = (html) => (html.match(/style="[^"]*opacity:0[;"]/g) ?? []).length;
  check("/ sin bloques ocultos hasta hidratar", ocultos(rawEs) === 0, `${ocultos(rawEs)} ocultos`);
  check("/en sin bloques ocultos hasta hidratar", ocultos(rawEn) === 0, `${ocultos(rawEn)} ocultos`);
  check("manifest.webmanifest", (await fetch(`${BASE}/manifest.webmanifest`)).ok);
  check("favicon 512", (await fetch(`${BASE}/icon.png`)).ok);
  check("apple-touch-icon", (await fetch(`${BASE}/apple-icon.png`)).ok);

  // Cero terceros al cargar: ni carátulas de YouTube ni preconnect.
  check("sin referencias a i.ytimg.com en el HTML", !hostsIn(rawEs).has("i.ytimg.com") && !hostsIn(rawEn).has("i.ytimg.com"));
  const videoIds = [...new Set([...rawEs.matchAll(/\/images\/videos\/([\w-]{11})\.webp/g)].map((m) => m[1]))];
  const postersOk = await Promise.all(videoIds.map(async (id) => (await fetch(`${BASE}/images/videos/${id}.webp`)).ok));
  check("carátulas de vídeo locales", videoIds.length > 0 && postersOk.every(Boolean), `${videoIds.length} vídeos`);
  // Todas las imágenes que cita el HTML tienen que existir (las fotos de la bio
  // salen de la galería; las miniaturas las genera images:optimize).
  const localImgs = [...new Set([...rawEs.matchAll(/(?:src|href)="(\/images\/[^"]+)"/g)].map((m) => m[1]))];
  const missing = [];
  for (const src of localImgs) if (!(await fetch(`${BASE}${src}`)).ok) missing.push(src);
  check("ninguna imagen rota en /", localImgs.length > 5 && missing.length === 0, missing.join(", ") || `${localImgs.length} imágenes`);
  check("hero: llamadas a la acción en el HTML", rawEs.includes('href="#media"') && rawEs.includes('href="#contacto"'));
  check("un h1 por árbol en /", (rawEs.match(/<h1/g) ?? []).length === 2);

  const rawEventos = await (await fetch(`${BASE}/eventos`)).text();
  const rawEventsEn = await (await fetch(`${BASE}/en/events`)).text();
  check("/eventos prerender español", rawEventos.includes(">Eventos<") && rawEventos.includes('<html lang="es"'));
  // El JSON-LD va escapado ("<" como \u003c) y tiene que seguir siendo JSON.
  const ldBlocks = [rawEs, rawEn, rawEventos, rawEventsEn].flatMap((html) =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])
  );
  const ldValid = ldBlocks.every((block) => {
    try {
      JSON.parse(block);
      return !block.includes("<");
    } catch {
      return false;
    }
  });
  check("JSON-LD: bloques válidos y sin \"<\" sin escapar", ldBlocks.length === 6 && ldValid, `${ldBlocks.length} bloques`);
  check("/en/events prerender inglés", rawEventsEn.includes(">Events<") && rawEventsEn.includes('<html lang="en"'));
  check("/eventos: el título es el h1", /<h1[^>]*>Eventos<\/h1>/.test(rawEventos) && /<h1[^>]*>Events<\/h1>/.test(rawEventsEn));
  check("/eventos hreflang cruzado", rawEventos.includes('href="https://www.maraghodoy.com/en/events"'));
  const rawSitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check("sitemap incluye eventos", rawSitemap.includes("/eventos") && rawSitemap.includes("/en/events"));
  // Desde una ruta propia el nav debe volver a la home, no apuntar a anclas inexistentes.
  check("/eventos: nav enlaza a la home", rawEventos.includes('href="/#media"'));
  check("/eventos: el logo del header lleva a la home", rawEventos.includes('href="/"'));
  check("/en/events: el logo del header lleva a /en", rawEventsEn.includes('href="/en"'));
  check(
    "/en/events: el conmutador enlaza a /eventos",
    /<a href="\/eventos" hrefLang="es"/.test(rawEventsEn) && /<a href="\/en\/events" hrefLang="en"/.test(rawEventos)
  );
  check(
    "/en/events: las notas van en inglés",
    rawEventsEn.includes("next to Torre Sevilla") && !rawEventsEn.includes("junto a") && rawEventos.includes("junto a Torre Sevilla")
  );

  // La 404 es un documento propio: con dos layouts raíz no hereda ninguno.
  const res404 = await fetch(`${BASE}/no-existe`);
  const raw404 = await res404.text();
  check(
    "404: documento con lang, título y noindex",
    res404.status === 404 &&
      raw404.includes('<html lang="es"') &&
      raw404.includes("<title>404 | Mara Ghodoy</title>") &&
      raw404.includes('<meta name="robots" content="noindex"/>')
  );

  // Las aserciones de listado valen igual con la lista vacía que poblada.
  const eventDates = [...rawEventos.matchAll(/dateTime="([^"]+)"/g)].map((m) => Date.parse(m[1]));
  if (eventDates.length === 0) {
    check("/eventos: estado vacío", rawEventos.includes("por confirmar"));
  } else {
    check("/eventos: JSON-LD MusicEvent", rawEventos.includes('"@type":"MusicEvent"'));
    check("/eventos: miga de pan", rawEventos.includes('"@type":"BreadcrumbList"'));
    // Con `party`, el MusicEvent se llama como el cartel y no sólo por la sala.
    const eventNames = [...rawEventos.matchAll(/"@type":"MusicEvent","name":"([^"]+)"/g)].map((m) => m[1]);
    check(
      "/eventos: JSON-LD con el nombre de la fiesta",
      eventNames.includes("Helion · Cosmos Club"),
      eventNames.slice(0, 3).join(" | ")
    );

    // Cada cartel se anuncia con fiesta y fecha: sólo con la sala, los de
    // Cosmos Club o Pandora sonaban todos igual en un lector de pantalla.
    const posterNames = [...rawEventos.matchAll(/aria-label="(Cartel: [^"]+)"/g)].map((m) => m[1]);
    check(
      "/eventos: cada cartel tiene un nombre accesible distinto",
      posterNames.length > 0 && new Set(posterNames).size === posterNames.length,
      `${new Set(posterNames).size}/${posterNames.length}`
    );

    // Sin partir por pasado/futuro: el HTML no puede depender del día del build.
    const descending = eventDates.every((d, i) => i === 0 || d <= eventDates[i - 1]);
    check(
      "/eventos: orden estricto de fecha más reciente a más antigua",
      descending,
      `${eventDates.length} fechas`
    );
    const posters = (rawEventos.match(/<img[^>]*\/images\/events\//g) ?? []).length;
    check("/eventos: filas sin cartel no dejan img rota", posters <= eventDates.length);
  }

  const browser = await chromium.launch({ executablePath: CHROME, headless: true });

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-ES" });
  const dp = await desktop.newPage();
  const pageErrors = [];
  dp.on("pageerror", (e) => pageErrors.push(e.message));
  await dp.goto(BASE, { waitUntil: "networkidle" });
  await hydrated(dp);

  const thirdParty = [];
  dp.on("request", (r) => {
    if (!r.url().startsWith(BASE) && !r.url().startsWith("data:")) thirdParty.push(r.url());
  });
  const notFound = [];
  dp.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("/_vercel/")) notFound.push(r.url());
  });
  check("sin iframes de terceros al cargar", (await dp.locator("iframe").count()) === 0);
  check("menú cerrado: no cuenta como diálogo", (await dp.locator('[role="dialog"]').count()) === 0);
  // El titular es el LCP: entra deslizando, nunca a opacidad 0, o el navegador
  // no lo cuenta como pintado hasta que acaba la animación.
  check(
    "hero: el titular entra sin fundido (LCP)",
    await dp.evaluate(() => getComputedStyle(document.querySelector("#presentacion h1")).animationName === "slide-in")
  );
  const bodyFont = await dp.evaluate(() => getComputedStyle(document.body).fontFamily);
  check("tipografía Space Grotesk aplicada", bodyFont.includes("Space Grotesk"), bodyFont);

  // El anillo de foco no deforma el botón: un `rounded-full` enfocado con el
  // teclado sigue siendo redondo.
  for (let i = 0; i < 15; i++) {
    await dp.keyboard.press("Tab");
    if (await dp.evaluate(() => document.activeElement?.matches('#presentacion a[href="#media"]'))) break;
  }
  const focusRing = await dp.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return {
      enfocado: el.matches('#presentacion a[href="#media"]:focus-visible'),
      radio: parseFloat(style.borderTopLeftRadius),
      anillo: style.outlineStyle,
    };
  });
  check(
    "foco: el botón del hero enfocado sigue redondo y con anillo",
    focusRing.enfocado && focusRing.radio > 100 && focusRing.anillo === "solid",
    JSON.stringify(focusRing)
  );

  // Las entradas al hacer scroll tienen que acabar todas visibles.
  const alto = await dp.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < alto; y += 500) {
    await dp.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await frames(dp);
  }
  const entradasVistas = () =>
    dp.evaluate(() => {
      const els = [...document.querySelectorAll(".reveal, [data-inview] > .reveal-item")].filter(
        (el) => el.offsetParent !== null
      );
      return {
        total: els.length,
        visibles: els.filter((el) => parseFloat(getComputedStyle(el).opacity) > 0.99).length,
      };
    });
  await eventually(async () => {
    const e = await entradasVistas();
    return e.total > 0 && e.visibles === e.total;
  });
  const entradas = await entradasVistas();
  check(
    "entradas: todos los bloques terminan visibles",
    entradas.total > 0 && entradas.visibles === entradas.total,
    `${entradas.visibles}/${entradas.total}`
  );
  check("sin peticiones a terceros en toda la página", thirdParty.length === 0, thirdParty.slice(0, 3).join(", "));
  check("sin 404 en toda la página", notFound.length === 0, notFound.slice(0, 3).join(", "));
  check(
    "galería: la rejilla pinta miniaturas, no originales",
    (await dp.locator('#media button img[src*="/gallery/thumbs/"]').count()) === 6 &&
      (await dp.locator('#media button img[src*="/gallery/gallery-"]').count()) === 0
  );
  check(
    "galería: el alt sale del locale",
    (await dp.locator('#media button img[alt="Mara Ghodoy — foto de prensa 1"]').count()) === 1
  );
  const rotas = await dp.evaluate(() =>
    [...document.images].filter((i) => i.offsetParent !== null && i.complete && i.naturalWidth === 0).map((i) => i.src)
  );
  check("ninguna imagen visible sin cargar", rotas.length === 0, rotas.join(", "));

  // El paralaje de la bio va atado al scroll: la foto tiene que moverse con él.
  // (Si un antepasado pasa a ser contenedor de scroll, se queda clavada.)
  const paralaje = await dp.evaluate(async () => {
    if (!CSS.supports("animation-timeline: view()")) return null;
    const el = document.querySelector("#principal .parallax");
    const top = el.getBoundingClientRect().top + scrollY;
    const at = async (y) => {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return getComputedStyle(el).transform;
    };
    return [await at(top - 500), await at(top + 300)];
  });
  check("bio: el paralaje responde al scroll", paralaje === null || paralaje[0] !== paralaje[1], String(paralaje));

  // La barra marca la sección que está a la vista.
  const activo = () => dp.evaluate(() => document.querySelector("header [aria-current]:not([hreflang])")?.textContent ?? "");
  await dp.locator("#rider").scrollIntoViewIfNeeded();
  await dp.evaluate(() => window.scrollBy(0, 200));
  await eventually(async () => (await activo()) === "Technical Rider");
  check("nav: marca Technical Rider al pasar por él", (await activo()) === "Technical Rider", await activo());
  await toTop(dp);
  await eventually(async () => (await activo()) === "Presentación");
  check("nav: arriba marca Presentación", (await activo()) === "Presentación", await activo());

  // Los botones del hero bajan a su sección.
  await dp.locator('#presentacion a[href="#contacto"]').click();
  await scrollSettled(dp);
  check(
    "hero: Booking baja a Contacto",
    await eventually(() =>
      dp.evaluate(() => {
        const r = document.getElementById("contacto").getBoundingClientRect();
        return r.top < innerHeight * 0.6 && r.bottom > 0;
      })
    )
  );
  await toTop(dp);
  await dp.locator('#presentacion a[href="#media"]').click();
  await scrollSettled(dp);
  // El aria-label del reproductor sale del locale: "Reproducir" en español.
  check(
    "hero: Escuchar deja el reproductor a la vista",
    await eventually(() =>
      dp.evaluate(() => {
        const r = document.querySelector('#media button[aria-label^="Reproducir: Electrolunch"]')?.getBoundingClientRect();
        return !!r && r.top >= 0 && r.bottom <= innerHeight;
      })
    )
  );

  // Copiar la bio deja en el portapapeles el texto de prensa entero.
  await desktop.grantPermissions(["clipboard-read", "clipboard-write"]);
  const bioBtn = dp.locator("#media button", { hasText: "Biografía" });
  await bioBtn.scrollIntoViewIfNeeded();
  await bioBtn.click();
  // La confirmación dura 2,5 s: se mira antes que el portapapeles.
  check("copiar bio: confirma en pantalla", await eventually(async () => (await bioBtn.innerText()).includes("copiada")));
  const clip = await dp.evaluate(() => navigator.clipboard.readText());
  check(
    "copiar bio: el portapapeles lleva los cinco párrafos",
    clip.includes("hardgroove y el hypnotic") && clip.includes("Grace Dahl") && clip.split("\n\n").length === 5,
    `${clip.length} caracteres`
  );
  // Fuera las tarjetas de Drive: en ese bloque sólo queda la de la bio.
  check(
    "prensa: sin tarjetas de descarga",
    (await dp.locator('#media a[href*="drive.google.com"]').count()) === 0 &&
      (await dp.locator("#media h3", { hasText: "Prensa" }).count()) === 1
  );

  // "Ver todos" despliega la lista en la misma página y lo anuncia.
  const seeAll = dp.locator("#eventos button[aria-expanded]");
  const teaserRows = await dp.locator("#eventos li").count();
  await seeAll.click();
  check(
    "eventos: \"Ver todos\" despliega la lista y lo anuncia",
    await eventually(
      async () =>
        (await seeAll.getAttribute("aria-expanded")) === "true" && (await dp.locator("#eventos li").count()) > teaserRows
    )
  );

  await toTop(dp);

  await dp.locator('header a[hreflang="en"]').click();
  await dp.waitForURL(`${BASE}/en`);
  check("toggle EN cambia URL a /en", (await dp.evaluate(() => location.pathname)) === "/en");
  check(
    "toggle EN cambia html lang",
    await eventually(() => dp.evaluate(() => document.documentElement.lang === "en"))
  );
  await hydrated(dp);

  await dp.locator("#principal").scrollIntoViewIfNeeded();
  await dp.mouse.wheel(0, 600);
  // El contenedor tarda ~1 s en aparecer, luego 250 ms de espera y ~62 ms por
  // palabra: un bloque largo necesita bastante más que el fundido solo.
  const reveladoVisto = () =>
    dp.evaluate(() => {
      const visibles = [...document.querySelectorAll("[data-reveal]")].filter(
        (el) => el.offsetParent !== null && el.getAttribute("data-reveal") === "run"
      );
      const palabras = visibles.flatMap((el) => [...el.querySelectorAll(".reveal-word")]);
      return {
        bloques: visibles.length,
        total: palabras.length,
        opacas: palabras.filter((w) => parseFloat(getComputedStyle(w).opacity) > 0.99).length,
      };
    });
  await eventually(
    async () => {
      const r = await reveladoVisto();
      return r.bloques > 0 && r.total > 0 && r.opacas === r.total;
    },
    { timeout: 12000 }
  );
  const revelado = await reveladoVisto();
  check(
    "bio: el revelado termina con todo el texto visible",
    revelado.bloques > 0 && revelado.total > 0 && revelado.opacas === revelado.total,
    `${revelado.opacas}/${revelado.total} palabras en ${revelado.bloques} bloques`
  );

  await dp.locator("#rider").scrollIntoViewIfNeeded();
  const riderItems = await dp.locator("#rider li").count();
  const riderCols = await dp.locator("#rider .rounded-2xl > div > div").count();
  check("rider: los tres grupos con sus 12 líneas", riderItems === 12, `${riderItems} líneas`);
  check("rider: dos columnas en escritorio", riderCols === 2, `${riderCols} columnas`);

  // La página está ya en inglés: el reproductor se anuncia como "Play".
  const ytFacade = dp.locator('button[aria-label^="Play: Mara Ghodoy"]').first();
  await ytFacade.scrollIntoViewIfNeeded();
  await ytFacade.click();
  check(
    "facade YouTube carga iframe al click",
    await eventually(async () => (await dp.locator('iframe[src*="youtube"]').count()) === 1)
  );

  const lightbox = dp.locator('[role="dialog"][aria-modal="true"]').first();
  const lightboxOpen = () => eventually(() => lightbox.isVisible());
  const lightboxClosed = () => eventually(async () => (await dp.locator('[role="dialog"]').count()) === 0);

  const thumb = dp.locator('button:has(img[src*="gallery"])').first();
  await thumb.scrollIntoViewIfNeeded();
  await thumb.click();
  check("lightbox abre", await lightboxOpen());
  const lbSrc = () => dp.locator('[role="dialog"] img').first().getAttribute("src");
  const lb1 = await lbSrc();
  check("lightbox: abre el original, no la miniatura", !!lb1 && !lb1.includes("/thumbs/"), lb1 ?? "");
  await dp.keyboard.press("ArrowRight");
  check(
    "lightbox: la flecha cambia de foto y queda visible",
    await eventually(
      async () =>
        (await lbSrc()) !== lb1 &&
        (await dp.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[role="dialog"] img')).opacity))) > 0.99
    )
  );
  await dp.keyboard.press("Escape");
  check("lightbox cierra con Escape", await lightboxClosed());

  await dp.goto(`${BASE}/eventos`, { waitUntil: "networkidle" });
  await hydrated(dp);

  // A la misma página en el otro idioma, no a la home.
  await dp.locator('header a[hreflang="en"]').click();
  await eventually(() => dp.evaluate(() => location.pathname === "/en/events"));
  check(
    "/eventos: el toggle EN lleva a /en/events",
    (await dp.evaluate(() => location.pathname)) === "/en/events",
    await dp.evaluate(() => location.pathname)
  );
  await dp.goto(`${BASE}/eventos`, { waitUntil: "networkidle" });
  await hydrated(dp);

  const posterThumbs = dp.locator('button:has(img[src*="/images/events/"])');
  const posterCount = await posterThumbs.count();
  check("/eventos: carteles renderizados", posterCount > 0, `${posterCount} carteles`);
  if (posterCount > 0) {
    // La miniatura es un derivado 4:5; el visor debe abrir el cartel entero.
    await posterThumbs.first().click();
    check("/eventos: cartel abre el visor", await lightboxOpen());
    const fullSrc = await lightbox.locator("img").first().getAttribute("src");
    check(
      "/eventos: el visor carga el cartel entero, no la miniatura",
      !!fullSrc && fullSrc.includes("/images/events/") && !fullSrc.includes("-thumb"),
      fullSrc ?? "sin src"
    );
    await dp.keyboard.press("Escape");
    await lightboxClosed();

    // Se pulsa el nombre de la sala, que cae fuera del botón del cartel.
    await dp.locator("#eventos li p, main li p").first().click();
    check("/eventos: la fila entera abre el visor", await lightboxOpen());
    await dp.keyboard.press("Escape");
    await lightboxClosed();
  }

  // La 404 es un documento entero: con su fuente, y el enlace vuelve a la home.
  await dp.goto(`${BASE}/no-existe`, { waitUntil: "networkidle" });
  const font404 = await dp.evaluate(() => getComputedStyle(document.querySelector("h1")).fontFamily);
  check("404: tipografía del sitio", font404.includes("Space Grotesk"), font404);
  await dp.locator("a", { hasText: "Volver al inicio" }).click();
  await dp.waitForURL(`${BASE}/`);
  check("404: el enlace vuelve a la home", await eventually(() => dp.locator("#presentacion h1").isVisible()));
  await desktop.close();

  // Un navegador en inglés en `/`: la página sigue en español —si no, Google la
  // ve como un duplicado de /en— y se le ofrece la versión inglesa.
  const english = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const ep = await english.newPage();
  ep.on("pageerror", (e) => pageErrors.push(e.message));
  await ep.goto(BASE, { waitUntil: "networkidle" });
  await hydrated(ep);
  check(
    "navegador en inglés: / sigue en español",
    (await ep.evaluate(() => document.documentElement.lang)) === "es" &&
      (await ep.locator("#principal").innerText()).includes("hardgroove y el hypnotic")
  );
  const sugerencia = ep.locator("aside", { hasText: "also available in English" });
  check("navegador en inglés: se sugiere /en", await eventually(() => sugerencia.isVisible()));
  await sugerencia.getByRole("button", { name: "View in English" }).click();
  await ep.waitForURL(`${BASE}/en`);
  check("la sugerencia lleva a /en", (await ep.evaluate(() => location.pathname)) === "/en");
  // Hidratada la página, la sugerencia ya habría salido si fuera a salir.
  await hydrated(ep);
  await frames(ep);
  check("en /en ya no se sugiere nada", (await ep.locator("aside[lang]").count()) === 0);
  await english.close();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "es-ES",
  });
  const mp = await mobile.newPage();
  mp.on("pageerror", (e) => pageErrors.push(e.message));
  await mp.goto(BASE, { waitUntil: "networkidle" });
  await hydrated(mp);
  check("móvil: slider visible", await mp.locator("h1").first().isVisible());
  check("móvil: la home tiene un único <main>", (await mp.locator("main").count()) === 1);

  const trackY = () =>
    mp.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector(".slider-track")).transform).m42);
  /** Espera a que el slider llegue a `y` y devuelve dónde ha quedado. */
  const trackAt = async (y) => {
    await eventually(async () => (await trackY()) === y);
    return trackY();
  };

  // Tabular no descuadra el slider: sólo el pase a la vista admite foco, así
  // que el navegador no tiene por qué desplazar el contenedor para enseñar otro.
  for (let i = 0; i < 6; i++) await mp.keyboard.press("Tab");
  const tabbed = await mp.evaluate(() => {
    const track = document.querySelector(".slider-track");
    return {
      scroll: track.parentElement.scrollTop,
      heroTop: Math.round(document.querySelector("h1").closest("[inert], .slider-track > div").getBoundingClientRect().top),
      inertes: [...track.children].filter((slide) => slide.inert).length,
      pases: track.children.length,
    };
  });
  check(
    "móvil: tabular no desplaza el slider",
    tabbed.scroll === 0 && tabbed.heroTop === 0 && tabbed.inertes === tabbed.pases - 1,
    JSON.stringify(tabbed)
  );

  // El slider se mueve con una transición CSS: tras deslizar, el pase 2 ocupa la pantalla.
  await mp.keyboard.press("ArrowDown");
  check("móvil: flecha abajo avanza un pase exacto", (await trackAt(-844)) === -844, `${await trackY()}px`);
  await mp.evaluate(() => {
    const el = document.querySelector(".slider-track").parentElement;
    const touch = (y) => [new Touch({ identifier: 1, target: el, clientX: 200, clientY: y })];
    el.dispatchEvent(new TouchEvent("touchstart", { touches: touch(600), changedTouches: touch(600), bubbles: true }));
    el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: touch(300), bubbles: true }));
  });
  check("móvil: deslizar avanza otro pase", (await trackAt(-1688)) === -1688, `${await trackY()}px`);
  // Un giro recoloca en seco y sin borde negro: el pase sigue llenando la pantalla.
  await mp.setViewportSize({ width: 390, height: 700 });
  check("móvil: al cambiar el alto el pase sigue encajado", (await trackAt(-1400)) === -1400, `${await trackY()}px`);
  await mp.setViewportSize({ width: 390, height: 844 });
  await trackAt(-1688);
  await mp.keyboard.press("Home");
  check("móvil: Home vuelve al hero", (await trackAt(0)) === 0, `${await trackY()}px`);

  // Botones del hero en móvil: conmutan de sección y dejan el hash.
  await mp.locator('a[href="#contacto"]:visible').first().click();
  check(
    "móvil: Booking del hero abre Contacto",
    await eventually(
      async () =>
        (await mp.evaluate(() => location.hash)) === "#contacto" &&
        (await mp.locator('a[href^="mailto:"]').first().isVisible())
    )
  );
  await mp.goBack();
  check("móvil: Atrás desde Contacto vuelve al hero", await eventually(() => mp.locator("h1").first().isVisible()));

  // Cajón: cerrado es inerte; abierto atrapa el foco; Escape lo cierra y lo devuelve.
  const drawer = mp.locator(".drawer-panel");
  const burger = mp.locator("header button[aria-expanded]");
  const drawerClosed = () =>
    eventually(() => drawer.evaluate((el) => el.inert && getComputedStyle(el).visibility === "hidden"));
  const drawerOpen = () =>
    eventually(() => drawer.evaluate((el) => !el.inert && Math.round(el.getBoundingClientRect().right) === innerWidth));
  check("móvil: cajón cerrado inerte y oculto", await drawerClosed());
  await burger.click();
  check("móvil: cajón abierto dentro de pantalla", await drawerOpen());
  check(
    "móvil: el foco entra en el cajón",
    await eventually(() => mp.evaluate(() => !!document.activeElement?.closest(".drawer-panel")))
  );
  // Abierto, el fondo queda inerte y las flechas ya no mueven el slider de detrás.
  await mp.keyboard.press("ArrowDown");
  await frames(mp);
  check(
    "móvil: con el cajón abierto el fondo es inerte y el slider no se mueve",
    await mp.evaluate(() => {
      const track = document.querySelector(".slider-track");
      return !!track.closest("[inert]") && track.style.transform === "translate3d(0px, 0px, 0px)";
    }),
    await mp.evaluate(() => document.querySelector(".slider-track").style.transform)
  );
  // El botón de cierre está en la cabecera, fuera del cajón: tabulando se llega.
  let llegaAlCierre = false;
  for (let i = 0; i < 14 && !llegaAlCierre; i++) {
    await mp.keyboard.press("Tab");
    llegaAlCierre = await mp.evaluate(() => document.activeElement === document.querySelector("header button[aria-expanded]"));
  }
  check("móvil: tabulando en el cajón se llega al botón de cierre", llegaAlCierre);
  await mp.keyboard.press("Tab");
  check(
    "móvil: del botón de cierre el foco vuelve al cajón",
    await mp.evaluate(() => !!document.activeElement?.closest(".drawer-panel"))
  );
  await mp.keyboard.press("Escape");
  check(
    "móvil: Escape cierra el cajón y devuelve el foco",
    (await drawerClosed()) &&
      (await eventually(() => mp.evaluate(() => !!document.activeElement?.closest("header"))))
  );

  await burger.click();
  await mp.locator('[role="dialog"] button', { hasText: "Media" }).click();
  check(
    "móvil: sección Media abre",
    await eventually(() => mp.locator("h3", { hasText: /Imágenes|Images/ }).first().isVisible())
  );
  // Se baja hasta el final, donde está "Ver más": la siguiente sección tiene que
  // abrirse arriba y no heredar este scroll.
  await mp.evaluate(() => {
    const shell = document.querySelector("[data-section-shell]");
    if (shell) shell.scrollTop = shell.scrollHeight;
  });

  await drawerClosed();
  await burger.click();
  await mp.locator('[role="dialog"] button', { hasText: /Eventos|Events/ }).click();
  check(
    "móvil: sección Eventos abre",
    await eventually(() => mp.locator("h2", { hasText: /Eventos|Events/ }).first().isVisible())
  );
  const shellTop = await mp.evaluate(() => document.querySelector("[data-section-shell]")?.scrollTop ?? -1);
  check("móvil: la sección nueva se abre arriba, sin el scroll de la anterior", shellTop === 0, `scrollTop ${shellTop}`);

  // La sección vive en la URL: enlaces profundos y botón Atrás.
  check(
    "móvil: navegar a una sección deja la URL en el hash",
    (await mp.evaluate(() => location.hash)) === "#eventos",
    await mp.evaluate(() => location.hash)
  );
  await mp.goBack();
  check(
    "móvil: Atrás vuelve a la sección anterior",
    await eventually(() => mp.locator("h3", { hasText: /Imágenes|Images/ }).first().isVisible())
  );

  await mp.goto(`${BASE}/#rider`, { waitUntil: "networkidle" });
  check(
    "móvil: /#rider abre el rider directamente",
    await eventually(() => mp.locator("h2", { hasText: /Technical Rider/ }).first().isVisible())
  );

  // Un hash mal formado no puede tirar la página: se queda en la presentación.
  await mp.goto(`${BASE}/#%`, { waitUntil: "networkidle" });
  await hydrated(mp);
  await frames(mp);
  check(
    "móvil: un hash mal formado (/#%) abre la presentación",
    (await mp.locator(".slider-track h1").isVisible()) && (await mp.evaluate(() => document.querySelector(".slider-track").children.length)) === 7
  );

  await mp.goto(`${BASE}/#contacto`, { waitUntil: "networkidle" });
  await eventually(() => mp.locator('a[href^="mailto:"]').first().isVisible());
  const email = await mp.evaluate(() => {
    const link = document.querySelector('a[href^="mailto:"]');
    const spans = link ? [...link.querySelectorAll("span")] : [];
    return {
      texto: link?.textContent ?? "",
      recortado: spans.some((el) => el.scrollWidth > el.clientWidth + 1),
    };
  });
  check(
    "móvil: el email de contacto se ve entero",
    email.texto.includes("booking@maraghodoy.com") && !email.recortado,
    email.texto
  );

  // /eventos scrollea como una página normal: la cabecera necesita su fondo.
  await mp.goto(`${BASE}/eventos`, { waitUntil: "networkidle" });
  await hydrated(mp);
  await mp.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  const headerBgOf = () => mp.evaluate(() => getComputedStyle(document.querySelector("header")).backgroundColor);
  await eventually(async () => !["rgba(0, 0, 0, 0)", "transparent"].includes(await headerBgOf()));
  const headerBg = await headerBgOf();
  check(
    "móvil: en /eventos la cabecera toma fondo al hacer scroll",
    headerBg !== "rgba(0, 0, 0, 0)" && headerBg !== "transparent",
    headerBg
  );

  // El visor en el móvil: deslizar cambia de cartel, pero con zoom el gesto es
  // para leerlo, y Atrás lo cierra sin salir de la página.
  await mp.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const viewer = mp.locator('[role="dialog"][aria-modal="true"]');
  const viewerSrc = () => viewer.locator("img").getAttribute("src");
  const viewerClosed = () => eventually(async () => (await viewer.count()) === 0);
  const swipeLeft = async () => {
    await viewer.evaluate((el) => {
      const touch = (x) => [new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })];
      el.dispatchEvent(new TouchEvent("touchstart", { touches: touch(300), changedTouches: touch(300), bubbles: true }));
      el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: touch(150), bubbles: true }));
    });
    await frames(mp);
  };
  const firstPoster = mp.locator("main li button").first();
  await firstPoster.tap();
  await viewer.waitFor();
  const poster1 = await viewerSrc();
  await swipeLeft();
  const poster2 = await viewerSrc();
  check("móvil: deslizar en el visor pasa al siguiente cartel", poster2 !== poster1, `${poster1} -> ${poster2}`);
  const cdp = await mobile.newCDPSession(mp);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2.5 });
  await eventually(() => mp.evaluate(() => window.visualViewport.scale > 2));
  await swipeLeft();
  check("móvil: con zoom, desplazarse no cambia de cartel", (await viewerSrc()) === poster2, await viewerSrc());
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await mp.goBack();
  check(
    "móvil: Atrás cierra el visor y no sale de /eventos",
    (await viewerClosed()) && new URL(mp.url()).pathname === "/eventos",
    mp.url()
  );
  // Cerrado con el aspa no deja entradas de más: el siguiente Atrás sí sale.
  await firstPoster.tap();
  await viewer.waitFor();
  await frames(mp);
  await viewer.locator("button").first().tap();
  await viewerClosed();
  await frames(mp);
  await mp.goBack();
  check(
    "móvil: tras cerrar con el aspa, Atrás vuelve a la página anterior",
    await eventually(() => new URL(mp.url()).pathname === "/"),
    mp.url()
  );
  await mobile.close();

  // Sin JavaScript la página se lee entera: nada depende de hidratar para verse.
  const nojs = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const np = await nojs.newPage();
  await np.goto(BASE, { waitUntil: "load" });
  check(
    "sin JS: hero, bio, rider y contacto visibles",
    (await np.locator("#presentacion h1").isVisible()) &&
      (await np.locator("#principal").innerText()).includes("Grace Dahl") &&
      (await np.locator("#rider li").count()) === 12 &&
      (await np.locator('#contacto a[href^="mailto:"]').isVisible())
  );
  // Las entradas `.enter` del hero son CSS y arrancan a opacidad 0: se espera a que acaben.
  const ocultosSinJsDe = () =>
    np.evaluate(() =>
      [...document.querySelectorAll("main *")]
        .filter((el) => el.offsetParent !== null && parseFloat(getComputedStyle(el).opacity) === 0)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`)
    );
  await eventually(async () => (await ocultosSinJsDe()).length === 0);
  const ocultosSinJs = await ocultosSinJsDe();
  check("sin JS: ningún elemento a opacidad 0", ocultosSinJs.length === 0, ocultosSinJs.join(" | "));
  // El cambio de idioma es un enlace: sin JS también lleva a /en.
  await np.locator('header a[hreflang="en"]').click();
  await np.waitForURL(`${BASE}/en`);
  check("sin JS: el conmutador de idioma lleva a /en", (await np.locator("html").getAttribute("lang")) === "en");
  await nojs.close();

  // Con movimiento reducido no hay animaciones ni transiciones de desplazamiento.
  const calm = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const cp = await calm.newPage();
  cp.on("pageerror", (e) => pageErrors.push(e.message));
  await cp.goto(BASE, { waitUntil: "networkidle" });
  await hydrated(cp);
  await cp.keyboard.press("ArrowDown");
  // Dos fotogramas y no más: con una transición en marcha el pase iría a medias.
  await frames(cp);
  const calmState = await cp.evaluate(() => ({
    y: new DOMMatrix(getComputedStyle(document.querySelector(".slider-track")).transform).m42,
    hero: getComputedStyle(document.querySelector(".hero-media")).animationName,
    flecha: getComputedStyle(document.querySelector(".animate-bounce")).animationName,
    words: [...document.querySelectorAll(".reveal-word")].every((w) => getComputedStyle(w).opacity === "1"),
  }));
  check(
    "movimiento reducido: el slider salta sin transición y nada se anima",
    calmState.y === -844 && calmState.hero === "none" && calmState.flecha === "none" && calmState.words,
    JSON.stringify(calmState)
  );
  await calm.close();

  // Franja 768–850: layout de escritorio con menú de hamburguesa.
  const tablet = await browser.newContext({ viewport: { width: 800, height: 1000 }, locale: "es-ES" });
  const tp = await tablet.newPage();
  tp.on("pageerror", (e) => pageErrors.push(e.message));
  await tp.goto(BASE, { waitUntil: "networkidle" });
  await hydrated(tp);
  await tp.locator("header button[aria-expanded]").click();
  await tp.locator('[role="dialog"] button', { hasText: "Technical Rider" }).click();
  await scrollSettled(tp);
  check(
    "tablet: el cajón baja al ancla y se cierra",
    await eventually(
      async () =>
        (await tp.evaluate(() => {
          const r = document.getElementById("rider").getBoundingClientRect();
          return r.top < innerHeight * 0.5 && r.bottom > 0;
        })) && (await tp.locator('[role="dialog"]').count()) === 0
    )
  );
  check(
    "tablet: sin scroll horizontal",
    await tp.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  );
  await tablet.close();

  // Cambio de año con el HTML del año anterior aún desplegado: el pie lleva el
  // año del build y el cliente calcula el suyo. No puede romper la hidratación.
  const newYear = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-ES" });
  const yp = await newYear.newPage();
  const yearErrors = [];
  yp.on("pageerror", (e) => yearErrors.push(e.message));
  await yp.clock.install({ time: new Date(`${new Date().getFullYear() + 1}-01-02T12:00:00Z`) });
  for (const path of ["/", "/eventos"]) {
    await yp.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await hydrated(yp);
    await frames(yp);
  }
  check("cambio de año: la página hidrata sin errores", yearErrors.length === 0, yearErrors.join("; ").slice(0, 200));
  await newYear.close();

  await browser.close();
  check("sin errores de página", pageErrors.length === 0, pageErrors.join("; "));
} catch (error) {
  check("la prueba llega hasta el final", false, error.stack);
}

console.log(failures === 0 ? "\nSmoke OK" : `\n${failures} fallos`);
process.exit(failures === 0 ? 0 : 1);
