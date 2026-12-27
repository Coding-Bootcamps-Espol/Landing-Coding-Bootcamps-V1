// Pasa el contenido editable del CMS (contenido/*.json) al HTML de las páginas.
// Cada bloque generado va entre <!-- contenido:NOMBRE --> y <!-- /contenido:NOMBRE -->:
// no lo edites a mano, se sobrescribe.
//
// Uso: npm run build:content   (y después npm run sync:layout, porque la barra
// promocional y el pie viven en el layout compartido de index.html)
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { idYoutube, miniatura } from "./youtube.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const TEMAS = [
  ["programas", "Programas y requisitos"],
  ["clases", "Clases y metodología"],
  ["admision", "Admisión"],
  ["certificacion", "Certificación y empleo"],
];
// Eventos de la galería que no son de una cohorte. Cada tipo tiene su carpeta en
// contenido/ y en img/, su formulario en .pages.yml, y su sección y filtro en la página.
const EVENTOS = {
  empleabilidad: { titulo: "Empleabilidad", antetitulo: "Después del bootcamp", texto: "Talleres, ferias y encuentros con empresas.", ancla: "evento" },
  general: { titulo: "General", antetitulo: "Todas las cohortes juntas", texto: "Celebraciones y encuentros donde se integran todas nuestras cohortes.", ancla: "general" },
};
const PROGRAMAS = { fs: "Full Stack Development", ds: "Data Science", bda: "Business Data Analytics" };

const leer = (archivo) => JSON.parse(readFileSync(join(root, "contenido", archivo), "utf8"));
const avisar = (mensaje) => console.log(`::warning::${mensaje}`);
const limpio = (texto) => String(texto ?? "").trim();
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const cuenta = (fotos, videos) => [fotos && plural(fotos, "foto", "fotos"), videos && plural(videos, "video", "videos")].filter(Boolean).join(" y ");

/* ── Texto ── */

function esc(texto) {
  return limpio(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function enlaceSeguro(url) {
  return /^(https?:\/\/|mailto:|tel:|#|\/(?!\/)|[\w-]+\.html)/i.test(url);
}

// Markdown mínimo del editor de respuestas: párrafos, listas, negrita, cursiva y enlaces.
// Todo lo demás se escapa, así que no se puede colar HTML desde el CMS.
function enLinea(texto) {
  const guardados = [];
  const guardar = (html) => `\u0000${guardados.push(html) - 1}\u0000`;
  return esc(texto)
    .replace(/\\([\\`*_{}[\]()#+\-.!~|])/g, (_, c) => guardar(c))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (todo, t, url) => (enlaceSeguro(url) ? `${guardar(`<a href="${url}">`)}${t}</a>` : t))
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w*])[*_]([^*_]+)[*_](?!\w)/g, "$1<em>$2</em>")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\u0000(\d+)\u0000/g, (_, n) => guardados[Number(n)]);
}

function markdown(texto) {
  return limpio(texto).replace(/\r/g, "").split(/\n\s*\n/).map((bloque) => {
    const lineas = bloque.split("\n").filter((l) => l.trim());
    const lista = (marca) => lineas.length > 0 && lineas.every((l) => marca.test(l));
    const items = (marca) => lineas.map((l) => `<li>${enLinea(l.replace(marca, ""))}</li>`).join("");
    if (lista(/^\s*[-*+]\s+/)) return `<ul>${items(/^\s*[-*+]\s+/)}</ul>`;
    if (lista(/^\s*\d+[.)]\s+/)) return `<ol>${items(/^\s*\d+[.)]\s+/)}</ol>`;
    return `<p>${enLinea(bloque)}</p>`;
  }).join("");
}

/* ── Fotos ── */

function medidasWebp(ruta) {
  const b = Buffer.alloc(30);
  const f = openSync(ruta, "r");
  readSync(f, b, 0, 30, 0);
  closeSync(f);
  const tipo = b.toString("ascii", 12, 16);
  if (tipo === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (tipo === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  if (tipo === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`${ruta} no es un WebP válido`);
}

// Devuelve null (y avisa) si la foto falta o no está optimizada: la página se publica sin ella.
function foto(ruta, donde) {
  const grande = limpio(ruta).replace(/^\//, "");
  const chica = grande.replace(/-1200\.webp$/, "-640.webp");
  if (!/^img\/[\w./-]+-1200\.webp$/.test(grande) || ![grande, chica].every((r) => existsSync(join(root, r)))) {
    avisar(`${donde}: la foto "${ruta ?? ""}" no existe o falta optimizarla (npm run imagenes). No se muestra.`);
    return null;
  }
  const [ancho, alto] = medidasWebp(join(root, grande));
  const [anchoChica] = medidasWebp(join(root, chica));
  const srcset = anchoChica < ancho ? `${chica} ${anchoChica}w, ${grande} ${ancho}w` : `${grande} ${ancho}w`;
  return { grande, img: (alt, sizes) => `<img src="${grande}" srcset="${srcset}" sizes="${sizes}" alt="${esc(alt)}" width="${ancho}" height="${alto}" loading="lazy">` };
}

/* ── Bloques ── */

const detalle = (p) => [`<summary>${esc(p.pregunta)}</summary>`, `<div class="accordion-body">${markdown(p.respuesta)}</div>`];

function bloquesFaq() {
  const todas = leer("preguntas.json").filter((p) => limpio(p.pregunta) && limpio(p.respuesta));
  const temas = TEMAS.map(([id, titulo]) => ({ id, titulo, preguntas: todas.filter((p) => p.tema === id) }))
    .filter((t) => t.preguntas.length)
    .map((t, i) => ({ ...t, num: String(i + 1).padStart(2, "0") }));
  return {
    "faq-chips": temas.map((t) => `<a class="chip" href="#${t.id}">${t.titulo}</a>`).join(""),
    "faq-temas": temas.map((t) => `<section class="faq-group" id="${t.id}" aria-labelledby="${t.id}-t" data-reveal><div class="faq-group-head"><span class="faq-group-num" aria-hidden="true">${t.num}</span><h2 id="${t.id}-t">${t.titulo}</h2><span class="faq-group-count">${plural(t.preguntas.length, "pregunta", "preguntas")}</span></div><div class="accordion">${t.preguntas.map((p) => `<details>${detalle(p).join("")}</details>`).join("")}</div></section>`).join(""),
    "faq-indice": temas.map((t) => `<li><a href="#${t.id}"><span class="faq-index-num">${t.num}</span><span class="faq-index-name">${t.titulo}</span><span class="faq-index-count">${t.preguntas.length}</span></a></li>`).join(""),
    "faq-inicio": todas.filter((p) => p.inicio).map((p) => `
          <details>
            ${detalle(p).join("\n            ")}
          </details>`).join("") + "\n          ",
  };
}

function bloquesTestimonios() {
  const { foto: principal, descripcion, testimonios = [] } = leer("testimonios.json");
  const lista = testimonios.filter((t) => limpio(t.nombre) && limpio(t.texto));
  // Si la foto grande falta, se usa la original para no dejar el hueco.
  const grande = foto(principal, "Testimonios") ?? foto("img/galeria/bootcampers-1200.webp", "Testimonios");
  const iniciales = (nombre) => limpio(nombre).split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  // Sin foto, la persona sale con sus iniciales.
  const retrato = (t) => (limpio(t.foto) && foto(t.foto, `Testimonio de ${t.nombre}`)?.img("", "4rem")) || esc(iniciales(t.nombre));
  const autor = (t) => `<div class="testimonial-author"><span class="avatar" aria-hidden="true">${retrato(t)}</span><cite><strong>${esc(t.nombre)}</strong><span>${esc(t.cargo)}</span></cite></div>`;
  // En las páginas de programa salen los tres o ninguno, y con la misma cantidad cada uno
  // (máximo 3), para que ningún programa parezca más flojo que otro.
  const porPrograma = Object.keys(PROGRAMAS).map((p) => [p, lista.filter((t) => t.programa === p)]);
  const cuantos = Math.min(3, ...porPrograma.map(([, suyos]) => suyos.length));
  const faltan = porPrograma.filter(([, suyos]) => !suyos.length).map(([p]) => PROGRAMAS[p]);
  if (faltan.length) console.log(`testimonios por programa: ocultos, falta al menos uno de ${faltan.join(", ")}`);
  const voces = ([p, suyos]) => [`testimonios-${p}`, cuantos ? `
        <section class="prog-block prog-voces" aria-labelledby="${p}-testimonios">
          <div class="section-head" data-reveal>
            <span class="eyebrow">Testimonios</span>
            <h3 id="${p}-testimonios">Lo que dicen de ${PROGRAMAS[p]}</h3>
          </div>
          <div class="voces">${suyos.slice(0, cuantos).map((t, i) => `
            <article class="voz" data-reveal style="--i:${i}"><blockquote><p>${esc(t.texto)}</p></blockquote>${autor(t)}</article>`).join("")}
          </div>
        </section>
        ` : ""];
  return {
    ...Object.fromEntries(porPrograma.map(voces)),
    "testimonios-foto": grande?.img(descripcion, "(min-width: 960px) 30vw, 100vw") ?? "",
    testimonios: lista.map((t, i) => `
                <article class="testimonial-slide" aria-label="Testimonio ${i + 1} de ${lista.length}"${i ? ' aria-hidden="true"' : ""}>
                  <blockquote><p>${esc(t.texto)}</p></blockquote>
                  ${autor(t)}
                </article>`).join("") + "\n                ",
    "testimonios-puntos": lista.map((_, i) => `
                <li role="presentation"><button class="carousel-dot" type="button" role="tab" aria-selected="${i === 0}"${i ? "" : ' aria-current="true"'} aria-label="Testimonio ${i + 1}" data-index="${i}"></button></li>`).join("") + "\n                ",
    "testimonios-estado": `<p class="visually-hidden" id="carousel-status" aria-live="polite" aria-atomic="true">Testimonio 1 de ${lista.length}</p>`,
  };
}

function bloquesPromo() {
  const { mensajes = [], boton = {} } = leer("promo.json");
  const enlace = enlaceSeguro(limpio(boton.enlace)) ? limpio(boton.enlace) : "solicita-informacion.html";
  // Cada copia lleva los mensajes dos veces para que la barra no deje huecos;
  // solo el primer botón recibe el foco del teclado.
  const vuelta = (conFoco) => mensajes.map((m) => `
              <span class="promo-item promo-normal">${[limpio(m.destacado) && `<strong>${esc(m.destacado)}</strong>`, esc(m.texto)].filter(Boolean).join(" ")}</span>`).join("")
    + (limpio(boton.texto) ? `
              <a class="promo-cta promo-normal" href="${esc(enlace)}"${conFoco ? "" : ' tabindex="-1"'}>${esc(boton.texto)}</a>` : "");
  return { "promo-1": vuelta(true) + vuelta(false) + "\n              ", "promo-2": vuelta(false) + vuelta(false) + "\n              " };
}

function bloquesGaleria() {
  const clases = { ancha: "is-wide", alta: "is-tall" };
  const fotos = leer("galeria-inicio.json").map((g) => ({ ...g, archivo: foto(g.foto, "Galería del inicio") })).filter((g) => g.archivo);
  return {
    "galeria-inicio": fotos.map((g, i) => `
          <li${clases[g.tamano] ? ` class="${clases[g.tamano]}"` : ""} data-reveal="scale" style="--i:${i}"><figure>${g.archivo.img(g.descripcion || g.titulo, g.tamano === "ancha" ? "(min-width: 768px) 46vw, 92vw" : "(min-width: 768px) 23vw, 46vw")}<figcaption>${esc(g.titulo)}</figcaption></figure></li>`).join("") + "\n          ",
  };
}

// Fotos y videos de una subsección. Los videos van justo después de la primera foto,
// para que no queden ocultos tras el botón "Ver todo".
function leerSeccion(s, donde) {
  const fotos = [].concat(s?.fotos ?? []).map((r) => foto(r, donde)).filter(Boolean);
  const videos = [].concat(s?.videos ?? []).map((v) => {
    const id = idYoutube(v?.enlace);
    if (!id) { avisar(`${donde}: "${v?.enlace ?? ""}" no es un enlace de un video de YouTube. No se muestra.`); return null; }
    const imagen = foto(miniatura(id), donde);
    return imagen && { ...imagen, video: id, titulo: limpio(v.titulo), vertical: /\/shorts\//i.test(v.enlace) };
  }).filter(Boolean);
  return { titulo: limpio(s?.titulo) || "Fotos", fotos: fotos.length, videos: videos.length, piezas: [...fotos.slice(0, 1), ...videos, ...fotos.slice(1)] };
}

// Cohortes y eventos: un JSON por álbum de fotos y videos.
function leerAlbumes(tipo) {
  const carpeta = join(root, "contenido", tipo);
  if (!existsSync(carpeta)) return [];
  return readdirSync(carpeta).filter((f) => f.endsWith(".json")).map((f) => {
    const album = leer(`${tipo}/${f}`);
    return { ...album, tipo, id: f.slice(0, -5), nombre: limpio(album.nombre) };
  })
    .filter((c) => {
      // Sin la autorización marcada, el álbum se queda como borrador.
      if (!c.autorizacion) { avisar(`${tipo}, "${c.nombre}": falta marcar la autorización de las fotos. No se publica.`); return false; }
      if ((tipo === "cohortes" && !PROGRAMAS[c.programa]) || !c.nombre) { avisar(`${tipo}, "${c.id}": falta el nombre o el programa. No se publica.`); return false; }
      c.secciones = [].concat(c.secciones ?? []).map((s) => leerSeccion(s, `${tipo}, "${c.nombre}"`)).filter((s) => s.piezas.length);
      if (!c.secciones.length) { avisar(`${tipo}, "${c.nombre}": no tiene fotos ni videos. No se publica.`); return false; }
      return true;
    })
    .sort((a, b) => limpio(b.fecha).localeCompare(limpio(a.fecha)) || a.nombre.localeCompare(b.nombre));
}

function mesYAnio(fecha) {
  const d = new Date(`${limpio(fecha).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  const texto = new Intl.DateTimeFormat("es-EC", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  return texto[0].toUpperCase() + texto.slice(1);
}

function bloquesCohortes() {
  const cohortes = leerAlbumes("cohortes");
  const eventos = Object.keys(EVENTOS).map((tipo) => ({ tipo, ...EVENTOS[tipo], albumes: leerAlbumes(tipo) })).filter((e) => e.albumes.length);
  const presentes = Object.keys(PROGRAMAS).filter((p) => cohortes.some((c) => c.programa === p));
  const filtro = (valor, texto, activo) => `<button class="chip" type="button" data-filtro="${valor}" aria-pressed="${activo}">${texto}</button>`;
  const categorias = [...presentes.map((p) => [p, PROGRAMAS[p]]), ...eventos.map((e) => [e.tipo, e.titulo])];
  const FLECHA = '<svg width="18" height="18" aria-hidden="true"><use href="img/icons.svg#i-arrow-left"/></svg>';
  const datosDe = (c) => {
    const evento = EVENTOS[c.tipo];
    const programa = evento ? "" : PROGRAMAS[c.programa];
    const fecha = mesYAnio(c.fecha);
    return {
      programa,
      grupo: programa || evento.titulo,
      categoria: evento ? c.tipo : c.programa,
      id: `${evento ? evento.ancla : "cohorte"}-${c.id.normalize("NFD").replace(/[^\w-]+/g, "")}`,
      fecha: fecha && `<time datetime="${esc(c.fecha).slice(0, 7)}">${fecha}</time>`,
      total: cuenta(c.secciones.reduce((n, s) => n + s.fotos, 0), c.secciones.reduce((n, s) => n + s.videos, 0)),
    };
  };
  // Portada en la galería: abre el álbum con el ancla (#id); lo muestra el CSS con :target.
  const tarjeta = (c, i) => {
    const { programa, categoria, id, fecha, total } = datosDe(c);
    const h = programa ? "h2" : "h3";
    return `
          <a class="cohorte cohorte--${categoria}" href="#${id}" data-programa="${categoria}" data-reveal style="--i:${i % 3}">
            <span class="cohorte-portada">${c.secciones[0].piezas[0].img("", "(min-width: 960px) 30vw, (min-width: 640px) 46vw, 92vw")}</span>${programa ? `
            <span class="cohorte-programa">${programa}</span>` : ""}
            <${h}>${esc(c.nombre)}</${h}>
            <span class="cohorte-datos">${[fecha, `<span>${total}</span>`].filter(Boolean).join("")}</span>
          </a>`;
  };
  const seccion = (c, s, idSeccion) => {
    const n = s.piezas.length;
    const extra = n - 5;
    const verTodo = s.videos ? `Ver todo (${n})` : `Ver las ${n} fotos`;
    let numFoto = 0;
    let numVideo = 0;
    const pieza = (p, i) => {
      if (!p.video) return `<a href="${p.grande}" data-foto>${p.img(`${c.nombre}, ${s.titulo}: foto ${++numFoto} de ${s.fotos}`, sizes(i))}</a>`;
      numVideo++;
      const titulo = p.titulo || `${c.nombre}, ${s.titulo}: video ${numVideo} de ${s.videos}`;
      return `<a href="https://www.youtube.com/watch?v=${p.video}" data-foto data-video="${p.video}"${p.vertical ? " data-vertical" : ""} data-titulo="${esc(titulo)}">${p.img(`Ver video: ${titulo}`, sizes(i))}<span class="album-play" aria-hidden="true"><svg width="24" height="24"><use href="img/icons.svg#i-play"/></svg></span></a>`;
    };
    const sizes = (i) => (n === 1 ? "92vw" : i ? "(min-width: 768px) 30vw, 46vw" : "(min-width: 768px) 46vw, 92vw");
    return `
          <section class="album-seccion" id="${idSeccion}" aria-labelledby="${idSeccion}-t">
            <div class="album-seccion-head">
              <div><h3 id="${idSeccion}-t">${esc(s.titulo)}</h3><p>${cuenta(s.fotos, s.videos)}</p></div>${extra > 0 ? `
              <button class="album-ver" type="button" data-ver-todas aria-expanded="false" aria-controls="${idSeccion}-f">${verTodo}</button>` : ""}
            </div>
            <ul class="album-fotos album-fotos--${Math.min(n, 5)}" id="${idSeccion}-f">${s.piezas.map((p, i) => `
              <li>${pieza(p, i)}${i === 4 && extra > 0 ? `<button class="album-mas" type="button" data-ver-todas aria-label="${verTodo}">+${extra}</button>` : ""}</li>`).join("")}
            </ul>
          </section>`;
  };
  const album = (c) => {
    const { grupo, categoria, id, fecha, total } = datosDe(c);
    const graduados = Number(c.graduados) > 0 ? `<span>${plural(Number(c.graduados), "graduado", "graduados")}</span>` : "";
    const ids = c.secciones.map((_, i) => `${id}-s${i + 1}`);
    return `
      <article class="album cohorte--${categoria}" id="${id}" aria-labelledby="${id}-t" tabindex="-1">
        <header class="page-hero album-hero">
          <div class="wrap page-hero-copy">
            <a class="album-volver" href="#galeria">${FLECHA} Toda la galería</a>
            <p class="cohorte-programa">${grupo}</p>
            <h2 id="${id}-t">${esc(c.nombre)}</h2>
            <p class="cohorte-datos">${[fecha, graduados, `<span>${total}</span>`].filter(Boolean).join("")}</p>${limpio(c.descripcion) ? `
            <p class="page-hero-lead">${esc(c.descripcion)}</p>` : ""}
          </div>
        </header>${c.secciones.length > 1 ? `
        <nav class="album-indice" aria-label="Subsecciones de ${esc(c.nombre)}" data-scrollspy><div class="wrap">${c.secciones.map((s, i) => `<a class="chip" href="#${ids[i]}">${esc(s.titulo)} (${s.piezas.length})</a>`).join("")}</div></nav>` : ""}
        <div class="wrap">${c.secciones.map((s, i) => seccion(c, s, ids[i])).join("")}
        </div>
      </article>`;
  };
  const hay = cohortes.length + eventos.length > 0;
  return {
    // Mientras no haya nada publicado, la página no se indexa ni se enlaza.
    "cohortes-robots": hay ? "" : '<meta name="robots" content="noindex">',
    "cohortes-sitemap": hay ? "<url><loc>https://bootcamps.espol.edu.ec/galeria.html</loc></url>" : "",
    "cohortes-enlace-inicio": hay ? '<p class="gallery-mas"><a class="btn" href="galeria.html">Ver toda la galería <svg class="btn-arrow" width="18" height="18" aria-hidden="true"><use href="img/icons.svg#i-arrow"/></svg></a></p>' : "",
    "cohortes-enlace-menu": hay ? '<li><a class="nav-link" href="galeria.html">Galería</a></li>' : "",
    "cohortes-enlace-pie": hay ? '<li><a href="galeria.html">Galería</a></li>' : "",
    "cohortes-filtros": categorias.length > 1 ? [filtro("", "Todo", true), ...categorias.map(([id, texto]) => filtro(id, texto, false))].join("") : "",
    "eventos": eventos.map((e, i) => `
    <section class="section${i % 2 ? " section--paper-2" : ""} cohortes-page" id="${e.tipo}" aria-labelledby="${e.tipo}-heading">
      <div class="wrap">
        <div class="section-head" data-reveal>
          <span class="eyebrow">${e.antetitulo}</span>
          <h2 id="${e.tipo}-heading">${e.titulo}</h2>
          <p>${e.texto}</p>
        </div>
        <div class="cohortes" data-cohortes>${e.albumes.map(tarjeta).join("")}
        </div>
      </div>
    </section>`).join("") + "\n    ",
    "albumes": [...cohortes, ...eventos.flatMap((e) => e.albumes)].map(album).join("") + "\n      ",
    "cohortes": cohortes.length ? cohortes.map(tarjeta).join("") + "\n        " : '<p class="cohortes-vacio">Estamos reuniendo las fotos de nuestras cohortes. Vuelve pronto.</p>',
  };
}

/* ── Escritura ── */

const bloques = { ...bloquesFaq(), ...bloquesTestimonios(), ...bloquesPromo(), ...bloquesGaleria(), ...bloquesCohortes() };
const PAGINAS = {
  "index.html": ["promo-1", "promo-2", "testimonios", "testimonios-puntos", "testimonios-estado", "testimonios-foto", "galeria-inicio", "cohortes-enlace-menu", "cohortes-enlace-inicio", "faq-inicio", "cohortes-enlace-pie"],
  "programas.html": ["testimonios-fs", "testimonios-ds", "testimonios-bda"],
  "preguntas.html": ["faq-chips", "faq-temas", "faq-indice"],
  "galeria.html": ["cohortes-robots", "cohortes-filtros", "cohortes", "eventos", "albumes"],
  "sitemap.xml": ["cohortes-sitemap"],
};
let cambiadas = 0;
for (const [pagina, nombres] of Object.entries(PAGINAS)) {
  const ruta = join(root, pagina);
  const antes = readFileSync(ruta, "utf8");
  let html = antes;
  for (const nombre of nombres) {
    const marca = new RegExp(`(<!-- contenido:${nombre} -->)[\\s\\S]*?(<!-- /contenido:${nombre} -->)`);
    if (!marca.test(html)) throw new Error(`${pagina} no tiene el bloque contenido:${nombre}`);
    html = html.replace(marca, (_, abre, cierra) => abre + bloques[nombre] + cierra);
  }
  if (html !== antes) { writeFileSync(ruta, html); cambiadas++; console.log(`actualizado: ${pagina}`); }
}
console.log(cambiadas ? `${cambiadas} archivo(s) con contenido nuevo` : "contenido ya actualizado");
