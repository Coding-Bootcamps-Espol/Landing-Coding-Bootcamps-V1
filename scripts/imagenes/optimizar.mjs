// Transformador de imágenes del CMS.
//
// Busca en contenido/ las fotos recién subidas (JPG, PNG o WebP de cualquier peso),
// crea dos versiones WebP livianas (640 y 1200 px de ancho máximo), actualiza la ruta
// en el JSON y borra la original. Al convertir se eliminan los metadatos de la foto
// (cámara, fecha y ubicación GPS).
//
// También baja la miniatura de cada video de YouTube a img/videos/.
//
// Una foto ya optimizada se reconoce porque termina en "-1200.webp".
// Uso: npm run imagenes   (el workflow de staging lo ejecuta en cada cambio)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { idYoutube, miniatura } from "../youtube.mjs";

const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const ANCHOS = [1200, 640];
const CALIDAD = 74;
const SUBIDA = /^\/?img\/(galeria|cohortes|empleabilidad|general)\/.+\.(jpe?g|png|webp)$/i;
const LISTA = /-1200\.webp$/;

const jsons = [];
(function buscar(carpeta) {
  for (const e of readdirSync(carpeta, { withFileTypes: true })) {
    if (e.isDirectory()) buscar(join(carpeta, e.name));
    else if (e.name.endsWith(".json")) jsons.push(join(carpeta, e.name));
  }
})(join(root, "contenido"));

function enDisco(ruta) {
  return join(root, ...ruta.replace(/^\//, "").split("/"));
}

function slug(texto) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "foto";
}

const kb = (bytes) => Math.round(bytes / 1024) + " KB";
const convertidas = new Map(); // ruta original → ruta nueva

async function escribirVersiones(origen, base) {
  for (const ancho of ANCHOS) {
    const destino = enDisco(`${base}-${ancho}.webp`);
    if (existsSync(destino)) continue;
    // .rotate() aplica la orientación EXIF antes de descartar los metadatos.
    const datos = await sharp(origen).rotate().resize({ width: ancho, withoutEnlargement: true }).webp({ quality: CALIDAD }).toBuffer();
    writeFileSync(destino, datos);
  }
}

async function optimizar(ruta) {
  if (convertidas.has(ruta)) return convertidas.get(ruta);
  const archivo = enDisco(ruta);
  if (!existsSync(archivo)) {
    console.log(`::warning::No existe ${ruta}; esa foto no se mostrará.`);
    return ruta;
  }
  if (LISTA.test(ruta)) {
    // Ya está lista: solo repone la versión pequeña si alguien la borró.
    await escribirVersiones(archivo, ruta.replace(LISTA, ""));
    return ruta;
  }
  try {
    const original = readFileSync(archivo);
    // La huella evita que dos fotos distintas llamadas "IMG_001.jpg" se pisen.
    const huella = createHash("sha256").update(original).digest("hex").slice(0, 6);
    const base = posix.join(posix.dirname(ruta), `${slug(basename(ruta, extname(ruta)))}-${huella}`);
    await escribirVersiones(original, base);
    const nueva = `${base}-1200.webp`;
    console.log(`${ruta} (${kb(original.length)}) → ${nueva} (${kb(statSync(enDisco(nueva)).size)})`);
    convertidas.set(ruta, nueva);
    return nueva;
  } catch (error) {
    console.log(`::warning::No se pudo procesar ${ruta}: ${error.message}`);
    return ruta;
  }
}

const videos = new Set();

async function bajarMiniatura(id) {
  const base = miniatura(id).replace(LISTA, "");
  if (ANCHOS.every((ancho) => existsSync(enDisco(`${base}-${ancho}.webp`)))) return;
  // No todos los videos tienen la versión grande. La otra es 4:3 con franjas negras: se recorta a 16:9.
  for (const [nombre, recorte] of [["maxresdefault"], ["hqdefault", { left: 0, top: 45, width: 480, height: 270 }]]) {
    try {
      const respuesta = await fetch(`https://i.ytimg.com/vi/${id}/${nombre}.jpg`, { signal: AbortSignal.timeout(15000) });
      if (!respuesta.ok) continue;
      const original = Buffer.from(await respuesta.arrayBuffer());
      mkdirSync(dirname(enDisco(base)), { recursive: true });
      await escribirVersiones(recorte ? await sharp(original).extract(recorte).toBuffer() : original, base);
      console.log(`miniatura del video ${id} guardada`);
      return;
    } catch (error) {
      console.log(`miniatura ${nombre} de ${id}: ${error.message}`);
    }
  }
  console.log(`::warning::No se pudo obtener la miniatura del video ${id}. Revisa que exista y que no sea privado; no se mostrará.`);
}

async function recorrer(valor) {
  if (typeof valor === "string" && idYoutube(valor)) videos.add(idYoutube(valor));
  if (typeof valor === "string") return SUBIDA.test(valor) ? optimizar(valor) : valor;
  if (Array.isArray(valor)) {
    const lista = [];
    for (const v of valor) lista.push(await recorrer(v));
    return lista;
  }
  if (valor && typeof valor === "object") {
    const copia = {};
    for (const [k, v] of Object.entries(valor)) copia[k] = await recorrer(v);
    return copia;
  }
  return valor;
}

for (const archivo of jsons) {
  const antes = JSON.parse(readFileSync(archivo, "utf8"));
  const despues = await recorrer(antes);
  if (JSON.stringify(antes) !== JSON.stringify(despues)) writeFileSync(archivo, JSON.stringify(despues, null, 2) + "\n");
}

for (const id of videos) await bajarMiniatura(id);

// Borra las originales, salvo que alguna página las use fuera de los bloques generados.
const fijo = readdirSync(root).filter((f) => f.endsWith(".html"))
  .map((f) => readFileSync(join(root, f), "utf8").replace(/<!-- contenido:([\w-]+)[\s\S]*?<!-- \/contenido:\1 -->/g, "")).join("\n");
for (const ruta of convertidas.keys()) {
  if (!fijo.includes(ruta.replace(/^\//, ""))) unlinkSync(enDisco(ruta));
}

console.log(convertidas.size ? `${convertidas.size} foto(s) optimizadas` : "no hay fotos nuevas por optimizar");
