import { spawn, spawnSync } from "node:child_process";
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

const server = spawn("npx", ["serve", "out", "-l", String(PORT)], {
  stdio: "ignore",
  shell: process.platform === "win32",
});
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
  // La bio va partida en un <span> por palabra para el revelado, así que hay que
  // comparar sobre el texto sin etiquetas, no sobre el HTML crudo.
  const plano = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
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
  check("hreflang presente", rawEs.includes('hrefLang="en"'));
  check("JSON-LD presente", rawEs.includes('"@type":"Person"'));
  check("robots.txt", (await fetch(`${BASE}/robots.txt`)).ok);
  const sitemapXml = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check("sitemap.xml con hreflang", sitemapXml.includes('hreflang="en"'));
  check("og.jpg", (await fetch(`${BASE}/images/og.jpg`)).ok);
  check("hreflang x-default", rawEs.includes('hrefLang="x-default"'));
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
  check("sin referencias a i.ytimg.com en el HTML", !rawEs.includes("ytimg.com") && !rawEn.includes("ytimg.com"));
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
  check("/en/events prerender inglés", rawEventsEn.includes(">Events<") && rawEventsEn.includes('<html lang="en"'));
  check("/eventos: el título es el h1", /<h1[^>]*>Eventos<\/h1>/.test(rawEventos) && /<h1[^>]*>Events<\/h1>/.test(rawEventsEn));
  check("/eventos hreflang cruzado", rawEventos.includes('href="https://www.maraghodoy.com/en/events"'));
  const rawSitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check("sitemap incluye eventos", rawSitemap.includes("/eventos") && rawSitemap.includes("/en/events"));
  // Desde una ruta propia el nav debe volver a la home, no apuntar a anclas inexistentes.
  check("/eventos: nav enlaza a la home", rawEventos.includes('href="/#media"'));
  check("/eventos: el logo del header lleva a la home", rawEventos.includes('href="/"'));
  check("/en/events: el logo del header lleva a /en", rawEventsEn.includes('href="/en"'));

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
  const bodyFont = await dp.evaluate(() => getComputedStyle(document.body).fontFamily);
  check("tipografía Space Grotesk aplicada", bodyFont.includes("Space Grotesk"), bodyFont);

  // Las entradas al hacer scroll tienen que acabar todas visibles.
  const alto = await dp.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < alto; y += 500) {
    await dp.evaluate((top) => window.scrollTo(0, top), y);
    await dp.waitForTimeout(80);
  }
  await dp.waitForTimeout(2000);
  const entradas = await dp.evaluate(() => {
    const els = [...document.querySelectorAll(".reveal, [data-inview] > .reveal-item")].filter(
      (el) => el.offsetParent !== null
    );
    return {
      total: els.length,
      visibles: els.filter((el) => parseFloat(getComputedStyle(el).opacity) > 0.99).length,
    };
  });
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
      await new Promise((r) => setTimeout(r, 200));
      return getComputedStyle(el).transform;
    };
    return [await at(top - 500), await at(top + 300)];
  });
  check("bio: el paralaje responde al scroll", paralaje === null || paralaje[0] !== paralaje[1], String(paralaje));

  // La barra marca la sección que está a la vista.
  const activo = () => dp.evaluate(() => document.querySelector("header [aria-current]")?.textContent ?? "");
  await dp.locator("#rider").scrollIntoViewIfNeeded();
  await dp.evaluate(() => window.scrollBy(0, 200));
  await dp.waitForTimeout(700);
  check("nav: marca Technical Rider al pasar por él", (await activo()) === "Technical Rider", await activo());
  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.waitForTimeout(900);
  check("nav: arriba marca Presentación", (await activo()) === "Presentación", await activo());

  // Los botones del hero bajan a su sección.
  await dp.locator('#presentacion a[href="#contacto"]').click();
  await dp.waitForTimeout(1800);
  check(
    "hero: Booking baja a Contacto",
    await dp.evaluate(() => {
      const r = document.getElementById("contacto").getBoundingClientRect();
      return r.top < innerHeight * 0.6 && r.bottom > 0;
    })
  );
  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.waitForTimeout(900);
  await dp.locator('#presentacion a[href="#media"]').click();
  await dp.waitForTimeout(1800);
  check(
    "hero: Escuchar deja el reproductor a la vista",
    await dp.locator('#media button[aria-label^="Play: Electrolunch"]').isVisible() &&
      (await dp.evaluate(() => {
        const r = document.querySelector('#media button[aria-label^="Play: Electrolunch"]').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      }))
  );

  // Copiar la bio deja en el portapapeles el texto de prensa entero.
  await desktop.grantPermissions(["clipboard-read", "clipboard-write"]);
  const bioBtn = dp.locator("#media button", { hasText: "Biografía" });
  await bioBtn.scrollIntoViewIfNeeded();
  await bioBtn.click();
  await dp.waitForTimeout(300);
  const clip = await dp.evaluate(() => navigator.clipboard.readText());
  check(
    "copiar bio: el portapapeles lleva los cinco párrafos",
    clip.includes("hardgroove y el hypnotic") && clip.includes("Grace Dahl") && clip.split("\n\n").length === 5,
    `${clip.length} caracteres`
  );
  check("copiar bio: confirma en pantalla", (await bioBtn.innerText()).includes("copiada"));

  await dp.evaluate(() => window.scrollTo(0, 0));
  await dp.waitForTimeout(600);

  await dp.locator("button", { hasText: "EN" }).first().click();
  await dp.waitForTimeout(400);
  check("toggle EN cambia URL a /en", (await dp.evaluate(() => location.pathname)) === "/en");
  check("toggle EN cambia html lang", (await dp.evaluate(() => document.documentElement.lang)) === "en");

  await dp.locator("#principal").scrollIntoViewIfNeeded();
  await dp.waitForTimeout(600);
  await dp.mouse.wheel(0, 600);
  // El contenedor tarda ~1 s en aparecer, luego 850 ms de espera y ~52 ms por
  // palabra: un bloque largo necesita bastante más que el fundido solo.
  await dp.waitForTimeout(6000);
  const revelado = await dp.evaluate(() => {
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
  check(
    "bio: el revelado termina con todo el texto visible",
    revelado.bloques > 0 && revelado.total > 0 && revelado.opacas === revelado.total,
    `${revelado.opacas}/${revelado.total} palabras en ${revelado.bloques} bloques`
  );

  await dp.locator("#rider").scrollIntoViewIfNeeded();
  await dp.waitForTimeout(400);
  const riderItems = await dp.locator("#rider li").count();
  const riderCols = await dp.locator("#rider .rounded-2xl > div > div").count();
  check("rider: los tres grupos con sus 12 líneas", riderItems === 12, `${riderItems} líneas`);
  check("rider: dos columnas en escritorio", riderCols === 2, `${riderCols} columnas`);

  await dp.locator('#media').scrollIntoViewIfNeeded();
  await dp.waitForTimeout(1000);
  const ytFacade = dp.locator('button[aria-label^="Play: Mara Ghodoy"]').first();
  await ytFacade.scrollIntoViewIfNeeded();
  await ytFacade.click();
  await dp.waitForTimeout(1200);
  check("facade YouTube carga iframe al click", (await dp.locator('iframe[src*="youtube"]').count()) === 1);

  const thumb = dp.locator('button:has(img[src*="gallery"])').first();
  await thumb.scrollIntoViewIfNeeded();
  await thumb.click();
  await dp.waitForTimeout(400);
  check("lightbox abre", await dp.locator('[role="dialog"][aria-modal="true"]').first().isVisible());
  const lbSrc = () => dp.locator('[role="dialog"] img').first().getAttribute("src");
  const lb1 = await lbSrc();
  check("lightbox: abre el original, no la miniatura", !!lb1 && !lb1.includes("/thumbs/"), lb1 ?? "");
  await dp.keyboard.press("ArrowRight");
  await dp.waitForTimeout(600);
  check("lightbox: la flecha cambia de foto y queda visible",
    (await lbSrc()) !== lb1 &&
      (await dp.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[role="dialog"] img')).opacity))) > 0.99
  );
  await dp.keyboard.press("Escape");
  await dp.waitForTimeout(300);
  check("lightbox cierra con Escape", (await dp.locator('[role="dialog"]').count()) === 0);

  await dp.goto(`${BASE}/eventos`, { waitUntil: "networkidle" });
  await dp.waitForTimeout(600);

  // A la misma página en el otro idioma, no a la home.
  await dp.locator("button", { hasText: "EN" }).first().click();
  await dp.waitForTimeout(1200);
  check(
    "/eventos: el toggle EN lleva a /en/events",
    (await dp.evaluate(() => location.pathname)) === "/en/events",
    await dp.evaluate(() => location.pathname)
  );
  await dp.goto(`${BASE}/eventos`, { waitUntil: "networkidle" });
  await dp.waitForTimeout(600);

  const posterThumbs = dp.locator('button:has(img[src*="/images/events/"])');
  const posterCount = await posterThumbs.count();
  check("/eventos: carteles renderizados", posterCount > 0, `${posterCount} carteles`);
  if (posterCount > 0) {
    // La miniatura es un derivado 4:5; el visor debe abrir el cartel entero.
    await posterThumbs.first().click();
    await dp.waitForTimeout(500);
    const dialog = dp.locator('[role="dialog"][aria-modal="true"]').first();
    check("/eventos: cartel abre el visor", await dialog.isVisible());
    const fullSrc = await dialog.locator("img").first().getAttribute("src");
    check(
      "/eventos: el visor carga el cartel entero, no la miniatura",
      !!fullSrc && fullSrc.includes("/images/events/") && !fullSrc.includes("-thumb"),
      fullSrc ?? "sin src"
    );
    await dp.keyboard.press("Escape");
    await dp.waitForTimeout(300);

    // Se pulsa el nombre de la sala, que cae fuera del botón del cartel.
    await dp.locator("#eventos li p, main li p").first().click();
    await dp.waitForTimeout(500);
    check(
      "/eventos: la fila entera abre el visor",
      await dp.locator('[role="dialog"][aria-modal="true"]').first().isVisible()
    );
    await dp.keyboard.press("Escape");
    await dp.waitForTimeout(300);
  }
  await desktop.close();

  // Un navegador en inglés en `/`: la página sigue en español —si no, Google la
  // ve como un duplicado de /en— y se le ofrece la versión inglesa.
  const english = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-US" });
  const ep = await english.newPage();
  ep.on("pageerror", (e) => pageErrors.push(e.message));
  await ep.goto(BASE, { waitUntil: "networkidle" });
  await ep.waitForTimeout(1200);
  check(
    "navegador en inglés: / sigue en español",
    (await ep.evaluate(() => document.documentElement.lang)) === "es" &&
      (await ep.locator("#principal").innerText()).includes("hardgroove y el hypnotic")
  );
  const sugerencia = ep.locator("aside", { hasText: "also available in English" });
  check("navegador en inglés: se sugiere /en", await sugerencia.isVisible());
  await sugerencia.getByRole("button", { name: "View in English" }).click();
  await ep.waitForURL(`${BASE}/en`);
  check("la sugerencia lleva a /en", (await ep.evaluate(() => location.pathname)) === "/en");
  await ep.waitForTimeout(1200);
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
  await mp.waitForTimeout(500);
  check("móvil: slider visible", await mp.locator("h1").first().isVisible());

  // El slider se mueve con una transición CSS: tras deslizar, el pase 2 ocupa la pantalla.
  const trackY = () =>
    mp.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector(".slider-track")).transform).m42);
  await mp.keyboard.press("ArrowDown");
  await mp.waitForTimeout(700);
  check("móvil: flecha abajo avanza un pase exacto", (await trackY()) === -844, `${await trackY()}px`);
  await mp.evaluate(() => {
    const el = document.querySelector(".slider-track").parentElement;
    const touch = (y) => [new Touch({ identifier: 1, target: el, clientX: 200, clientY: y })];
    el.dispatchEvent(new TouchEvent("touchstart", { touches: touch(600), changedTouches: touch(600), bubbles: true }));
    el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: touch(300), bubbles: true }));
  });
  await mp.waitForTimeout(700);
  check("móvil: deslizar avanza otro pase", (await trackY()) === -1688, `${await trackY()}px`);
  // Un giro recoloca en seco y sin borde negro: el pase sigue llenando la pantalla.
  await mp.setViewportSize({ width: 390, height: 700 });
  await mp.waitForTimeout(500);
  check("móvil: al cambiar el alto el pase sigue encajado", (await trackY()) === -1400, `${await trackY()}px`);
  await mp.setViewportSize({ width: 390, height: 844 });
  await mp.waitForTimeout(500);
  await mp.keyboard.press("Home");
  await mp.waitForTimeout(700);
  check("móvil: Home vuelve al hero", (await trackY()) === 0, `${await trackY()}px`);

  // Botones del hero en móvil: conmutan de sección y dejan el hash.
  await mp.locator('a[href="#contacto"]:visible').first().click();
  await mp.waitForTimeout(800);
  check(
    "móvil: Booking del hero abre Contacto",
    (await mp.evaluate(() => location.hash)) === "#contacto" &&
      (await mp.locator('a[href^="mailto:"]').first().isVisible())
  );
  await mp.goBack();
  await mp.waitForTimeout(800);
  check("móvil: Atrás desde Contacto vuelve al hero", await mp.locator("h1").first().isVisible());

  // Cajón: cerrado es inerte; abierto atrapa el foco; Escape lo cierra y lo devuelve.
  const drawer = mp.locator(".drawer-panel");
  check("móvil: cajón cerrado inerte y oculto",
    (await drawer.evaluate((el) => el.inert && getComputedStyle(el).visibility === "hidden")));
  await mp.locator("header button[aria-expanded]").click();
  await mp.waitForTimeout(500);
  check("móvil: cajón abierto dentro de pantalla",
    await drawer.evaluate((el) => !el.inert && Math.round(el.getBoundingClientRect().right) === innerWidth));
  check("móvil: el foco entra en el cajón", await mp.evaluate(() => !!document.activeElement?.closest(".drawer-panel")));
  await mp.keyboard.press("Escape");
  await mp.waitForTimeout(500);
  check("móvil: Escape cierra el cajón y devuelve el foco",
    (await drawer.evaluate((el) => el.inert && getComputedStyle(el).visibility === "hidden")) &&
      (await mp.evaluate(() => !!document.activeElement?.closest("header"))));

  await mp.locator("header button[aria-expanded]").click();
  await mp.waitForTimeout(500);
  await mp.locator('[role="dialog"] button', { hasText: "Media" }).click();
  await mp.waitForTimeout(800);
  check("móvil: sección Media abre", await mp.locator("h3", { hasText: /Imágenes|Images/ }).first().isVisible());
  // Se baja hasta el final, donde está "Ver más": la siguiente sección tiene que
  // abrirse arriba y no heredar este scroll.
  await mp.evaluate(() => {
    const shell = document.querySelector("[data-section-shell]");
    if (shell) shell.scrollTop = shell.scrollHeight;
  });
  await mp.waitForTimeout(300);

  await mp.locator("header button[aria-expanded]").click();
  await mp.waitForTimeout(500);
  await mp.locator('[role="dialog"] button', { hasText: /Eventos|Events/ }).click();
  await mp.waitForTimeout(800);
  check("móvil: sección Eventos abre", await mp.locator("h2", { hasText: /Eventos|Events/ }).first().isVisible());
  const shellTop = await mp.evaluate(() => document.querySelector("[data-section-shell]")?.scrollTop ?? -1);
  check("móvil: la sección nueva se abre arriba, sin el scroll de la anterior", shellTop === 0, `scrollTop ${shellTop}`);

  // La sección vive en la URL: enlaces profundos y botón Atrás.
  check(
    "móvil: navegar a una sección deja la URL en el hash",
    (await mp.evaluate(() => location.hash)) === "#eventos",
    await mp.evaluate(() => location.hash)
  );
  await mp.goBack();
  await mp.waitForTimeout(800);
  check(
    "móvil: Atrás vuelve a la sección anterior",
    await mp.locator("h3", { hasText: /Imágenes|Images/ }).first().isVisible()
  );

  await mp.goto(`${BASE}/#rider`, { waitUntil: "networkidle" });
  await mp.waitForTimeout(900);
  check(
    "móvil: /#rider abre el rider directamente",
    await mp.locator("h2", { hasText: /Technical Rider/ }).first().isVisible()
  );

  await mp.goto(`${BASE}/#contacto`, { waitUntil: "networkidle" });
  await mp.waitForTimeout(900);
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
  await mp.waitForTimeout(600);
  await mp.evaluate(() => window.scrollTo(0, 600));
  await mp.waitForTimeout(500);
  const headerBg = await mp.evaluate(() => getComputedStyle(document.querySelector("header")).backgroundColor);
  check(
    "móvil: en /eventos la cabecera toma fondo al hacer scroll",
    headerBg !== "rgba(0, 0, 0, 0)" && headerBg !== "transparent",
    headerBg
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
  await np.waitForTimeout(2500);
  const ocultosSinJs = await np.evaluate(() =>
    [...document.querySelectorAll("main *")]
      .filter((el) => el.offsetParent !== null && parseFloat(getComputedStyle(el).opacity) === 0)
      .map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`)
  );
  check("sin JS: ningún elemento a opacidad 0", ocultosSinJs.length === 0, ocultosSinJs.join(" | "));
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
  await cp.waitForTimeout(400);
  await cp.keyboard.press("ArrowDown");
  await cp.waitForTimeout(60);
  const calmState = await cp.evaluate(() => ({
    y: new DOMMatrix(getComputedStyle(document.querySelector(".slider-track")).transform).m42,
    hero: getComputedStyle(document.querySelector(".hero-media")).animationName,
    words: [...document.querySelectorAll(".reveal-word")].every((w) => getComputedStyle(w).opacity === "1"),
  }));
  check(
    "movimiento reducido: el slider salta sin transición y nada se anima",
    calmState.y === -844 && calmState.hero === "none" && calmState.words,
    JSON.stringify(calmState)
  );
  await calm.close();

  // Franja 768–850: layout de escritorio con menú de hamburguesa.
  const tablet = await browser.newContext({ viewport: { width: 800, height: 1000 }, locale: "es-ES" });
  const tp = await tablet.newPage();
  tp.on("pageerror", (e) => pageErrors.push(e.message));
  await tp.goto(BASE, { waitUntil: "networkidle" });
  await tp.locator("header button[aria-expanded]").click();
  await tp.waitForTimeout(500);
  await tp.locator('[role="dialog"] button', { hasText: "Technical Rider" }).click();
  await tp.waitForTimeout(1800);
  check(
    "tablet: el cajón baja al ancla y se cierra",
    (await tp.evaluate(() => {
      const r = document.getElementById("rider").getBoundingClientRect();
      return r.top < innerHeight * 0.5 && r.bottom > 0;
    })) && (await tp.locator('[role="dialog"]').count()) === 0
  );
  check(
    "tablet: sin scroll horizontal",
    await tp.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  );
  await tablet.close();

  await browser.close();
  check("sin errores de página", pageErrors.length === 0, pageErrors.join("; "));
} finally {
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(server.pid), "/f", "/t"], { stdio: "ignore" });
  } else {
    server.kill();
  }
}

console.log(failures === 0 ? "\nSmoke OK" : `\n${failures} fallos`);
process.exit(failures === 0 ? 0 : 1);
