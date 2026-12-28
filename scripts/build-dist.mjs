// Assembles the static, deployable site into /dist for the production Apache server.
// Run after `tsc` so js/ reflects the latest ts/ sources.
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");

const files = [
  "index.html",
  "programas.html",
  "nosotros.html",
  "contacto.html",
  "galeria.html",
  "preguntas.html",
  "solicita-informacion.html",
  "gracias.html",
  "privacidad.html",
  "inscripcion.html",
  "404.html",
  "favicon.png",
  ".htaccess",
  "robots.txt",
  "sitemap.xml",
];

const dirs = ["css", "js", "img"];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const file of files) {
  const src = join(root, file);
  if (existsSync(src)) {
    cpSync(src, join(dist, file));
  }
}

for (const dir of dirs) {
  const src = join(root, dir);
  if (existsSync(src)) {
    cpSync(src, join(dist, dir), { recursive: true });
  }
}

// Las fotos de cohortes y eventos solo se publican si alguna página las usa: las de un
// álbum sin autorización no llegan a producción aunque estén en el repositorio.
const paginas = files.filter((f) => f.endsWith(".html") && existsSync(join(dist, f))).map((f) => readFileSync(join(dist, f), "utf8")).join("\n");
for (const dir of ["img/cohortes", "img/empleabilidad", "img/general", "img/videos"]) {
  const carpeta = join(dist, dir);
  if (!existsSync(carpeta)) continue;
  for (const foto of readdirSync(carpeta)) {
    if (!paginas.includes(`${dir}/${foto}`)) rmSync(join(carpeta, foto), { recursive: true });
  }
}

console.log(`dist/ generado en ${dist}`);
