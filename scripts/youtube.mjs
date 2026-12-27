// Enlaces de YouTube del CMS: lo usan build-content.mjs y imagenes/optimizar.mjs.
const ENLACE = /^(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i;

// Devuelve el identificador del video, o "" si el texto no es un enlace de YouTube.
export function idYoutube(texto) {
  return String(texto ?? "").trim().match(ENLACE)?.[1] ?? "";
}

// Miniatura guardada en el repositorio: así la galería no pide nada a YouTube hasta que alguien reproduce.
export const miniatura = (id) => `img/videos/${id}-1200.webp`;
