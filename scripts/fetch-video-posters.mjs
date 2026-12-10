/**
 * Carátulas de los vídeos, servidas desde el propio dominio. Con la miniatura
 * de i.ytimg.com la página abría una conexión a un tercero sólo para pintar
 * dos imágenes, y además a 480 px. Lee los ids de `videos` en
 * src/content/site.ts y deja public/images/videos/<id>.webp. Idempotente: no
 * vuelve a bajar lo que ya está.
 */
import sharp from "sharp";
import { access, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "images", "videos");
const site = await readFile(path.join(ROOT, "src", "content", "site.ts"), "utf8");
const block = site.match(/videos:\s*\[([\s\S]*?)\]/)?.[1] ?? "";
const ids = [...block.matchAll(/id:\s*"([\w-]{11})"/g)].map((m) => m[1]);

if (ids.length === 0) {
  console.error("No se han encontrado ids en `videos` de src/content/site.ts.");
  process.exit(1);
}

await mkdir(OUT, { recursive: true });

// De mayor a menor: no todos los vídeos tienen la de 1280.
const SIZES = ["maxresdefault", "sddefault", "hqdefault"];

for (const id of ids) {
  const out = path.join(OUT, `${id}.webp`);
  if (await access(out).then(() => true, () => false)) continue;

  let buffer;
  for (const size of SIZES) {
    const res = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`);
    if (res.ok) {
      buffer = Buffer.from(await res.arrayBuffer());
      break;
    }
  }
  if (!buffer) {
    console.error(`${id}: YouTube no devuelve carátula.`);
    process.exitCode = 1;
    continue;
  }

  // 16:9 siempre: las de 4:3 traen bandas negras arriba y abajo.
  await sharp(buffer)
    .resize(800, 450, { fit: "cover", position: "centre" })
    .webp({ quality: 72, effort: 6 })
    .toFile(out);
  console.log(`videos/${id}.webp`);
}
