# AGENTS.md — Landing Coding Bootcamps ESPOL

Guía para agentes de código (Codex u otros) que trabajen en este repositorio. Explica qué es el sitio, cómo está armado, cómo se trabaja, qué se puede hacer sin preguntar y qué no. `CLAUDE.md` tiene la misma información con más detalle histórico; si algo cambia, actualiza los dos archivos.

---

## 1. Qué es

Sitio institucional estático, en español, de **Coding Bootcamps ESPOL** (https://bootcamps.espol.edu.ec/). Promociona tres programas, cuenta quiénes somos y capta interesados (formulario de información + formulario de contacto). Reemplazó al WordPress anterior el 2026-11-01.

- Sin backend, sin framework, sin bundler: **HTML5 + CSS3 + TypeScript compilado 1:1 a JS**.
- Programas: **Desarrollo Web / Full Stack** (`#desarrollo-web`, prefijo `fs`), **Ciencia de Datos** (`#ciencia-de-datos`, `ds`), **Business Data Analytics** (`#business-data-analytics`, `bda`).
- El usuario (dueño del proyecto) habla español: responde en español, primero el resultado y después los detalles.

## 2. Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias (solo TypeScript). `node_modules/` está commiteado: es así a propósito, no lo "arregles". |
| `npm run build` | `tsc`: compila `ts/*.ts` → `js/*.js`. |
| `npm run sync:layout` | Copia el header y el footer de `index.html` al resto de páginas y marca `aria-current`. |
| `npm run contenido` | Optimiza las fotos nuevas, pasa `contenido/*.json` al HTML y sincroniza el layout. |
| `npm run build:dist` | `tsc` + `scripts/build-dist.mjs`: genera `dist/` (lo que va a producción). `dist/` está en `.gitignore`: nunca lo commitees. |
| Vista previa local | Cualquier servidor estático en la raíz, p. ej. `npx http-server -p 8000 -c-1` o `python -m http.server 8000` (en esta PC no hay Python; un servidor de Node sirve). |

No hay linter ni tests (`npm test` falla a propósito). Para verificar, abre las páginas en un navegador y mira la consola.

## 3. Estructura

```
*.html                 páginas (todas en la raíz; no las muevas a subcarpetas)
css/site.css           único CSS que enlazan las páginas; importa css/v2/*
css/v2/tokens.css      TODOS los colores, fuentes, tamaños, espacios, radios, sombras
css/v2/base|layout|components|home|pages|effects.css
css/v2/navidad.css     temporada navideña (ver §8)
ts/*.ts                código fuente  →  js/*.js (compilado, se commitea)
img/                   imágenes (webp), img/icons.svg = sprite de íconos y logos
scripts/               sync-layout.mjs, build-dist.mjs, actualizar-produccion.sh
.github/workflows/     deploy-staging.yml, deploy-production.yml
.htaccess              redirecciones 301 del WordPress viejo, 404, caché
docs/                  documentación interna (PLAN.md es histórico); docs/*.pdf ignorados
```

### Páginas

- **index.html** — Inicio: hero, marquesina de tecnologías, tarjetas de programas, metodología, pasos de admisión, testimonios (carrusel), galería, 4 preguntas frecuentes + "Ver todas", CTA de contacto. **Aquí vive el layout compartido** (ver abajo).
- **programas.html** — Un programa a la vez con selector segmentado (`[data-tabs]`, botones `role="tab"` → `role="tabpanel"`). El hash de la URL abre el panel (`programas.html#ciencia-de-datos`). Cada panel: hero de color con KPIs, beneficios, malla como **"camino"** (`.road`, módulos M0…Mn con chips de tecnologías, el M0 es propedéutico: JavaScript en FS, Python en DS/BDA), caja "Transversales" (Scrum, QGIS, FastAPI, Streamlit, igual en los tres), "Tu semana" (horario), qué incluye, **Macro Credencial ESPOL** (los tres programas: en FS como bloque, en DS y BDA como primer punto de "Qué incluye"; solo FS lista certificaciones internacionales con logo de la empresa, nunca el badge), admisión. Se edita a mano.
- **solicita-informacion.html** — Formulario de **Tally** embebido (`data-tally-src`). Un listener de `postMessage` manda eventos a Mixpanel y redirige a `gracias.html?programa=...`. Tally valida y guarda; la página no.
- **gracias.html** — Confirmación (`noindex`). `ts/gracias.ts` lee `?programa=` y arma el enlace de WhatsApp (`593979631573`).
- **nosotros.html** — Quiénes somos, misión/visión, cifras, equipo (fotos en `img/equipo/`), empresas de la industria como **texto** (`.name-wall`), no como logos (son empleadores de los instructores, no aliados). Solo la Dra. Carmen Vaca tiene biografía.
- **preguntas.html** — FAQ por temas (`#programas`, `#clases`, `#admision`, `#certificacion`), buscador sin tildes (`[data-faq-search]`), índice lateral fijo en escritorio.
- **contacto.html** — Tarjetas de contacto, formulario (`ts/contacto.ts`), mapa, redes.
- **privacidad.html** — Aviso de privacidad (enlazado en el footer y junto a los dos formularios), con un botón para desactivar la analítica (`initAnaliticaOptOut`). No inventes datos legales: los da el usuario.
- **404.html** — Página de error (`noindex`, sin analítica).
- **inscripcion.html** — URL vieja: redirige a `solicita-informacion.html` manteniendo la query.
- **playground.html** — Galería interna de componentes con el diseño **viejo** (`css/styles.css`). Solo staging: no está en `build-dist.mjs`.

### Layout compartido (importante)

No hay plantillas. El header (barra promo + nav) y el footer (+ burbuja de WhatsApp) están en `index.html` entre `<!-- layout:header -->…<!-- /layout:header -->` y `<!-- layout:footer -->…<!-- /layout:footer -->`. **Edítalos solo en `index.html`** y corre `npm run sync:layout`. Los enlaces del nav/footer son absolutos (`programas.html`, `index.html#metodologia`).

### Contenido editable (CMS)

Personas no técnicas editan en **Pages CMS** (`.pages.yml` define qué pueden tocar), que guarda en `contenido/*.json` con un commit. No hay base de datos.

- `scripts/build-content.mjs` escribe cada bloque entre `<!-- contenido:NOMBRE -->…<!-- /contenido:NOMBRE -->`. **No edites dentro de esas marcas**: cambia el JSON o la plantilla del script. Si agregas un campo, agrégalo también a `.pages.yml` o el panel lo borra al guardar.
- Editable: preguntas, testimonios (foto de la sección y foto opcional por persona; en las páginas de programa salen los tres programas o ninguno, con la misma cantidad), galería del inicio, barra promocional (solo los mensajes normales), cohortes y los eventos de empleabilidad y general (integraciones de todas las cohortes), cada tipo con su sección en galeria.html. Para otro tipo de evento: `EVENTOS` en el script, `SUBIDA` en `optimizar.mjs`, `.pages.yml` y las carpetas en `contenido/` e `img/`.
- `scripts/imagenes/optimizar.mjs` convierte las fotos a WebP de 1200 y 640 px, quita los metadatos (GPS) y borra la original.
- **galeria.html**: tarjetas de portada y un `.album` por cohorte o evento en la misma página; el ancla de la URL decide cuál se ve (CSS `:target`/`:has()`). Cada JSON lleva `secciones` (`titulo` + `fotos` + `videos`, solo enlaces de YouTube: la miniatura se guarda en `img/videos/` y el reproductor se carga al hacer clic); la portada es la primera foto de la primera. Desde la sexta foto se ocultan tras "Ver las N fotos". Una cohorte o evento solo se publica si `autorizacion` es true. `build-dist.mjs` no copia a producción las fotos que ninguna página usa, pero el repo es público: no subas fotos sin autorización. Sin nada publicado, la página es `noindex` y no se enlaza.
- Al hacer push a `develop`, el workflow regenera el HTML y lo guarda con un commit de `github-actions[bot]`: haz `git pull` antes de volver a subir cambios.

### TypeScript

- Fuente: `ts/*.ts`. Salida: `js/*.js` (commiteada). **Nunca edites `js/` a mano**; edita el `.ts` y corre `npm run build`. `tsconfig`: ES2022, `strict`.
- `ts/sitio.ts` (todas las páginas): menú móvil, estado del header al hacer scroll, aparición al hacer scroll (`data-reveal`, `data-reveal="scale|left"`, retraso con `style="--i:n"`), contadores (`data-count`), inclinación 3D (`data-tilt`), carrusel de testimonios, botones de la marquesina (`data-marquee-step`), pestañas (`data-tabs`), lista desplegable (`data-roster`, sin uso ahora), scrollspy, buscador de FAQ, evento Mixpanel `program_clicked` (`data-program-name`) y toda la Navidad (`initNavidad()`). Cada `init*` comprueba que sus elementos existan: el mismo script sirve en todas las páginas.
- `ts/contacto.ts`, `ts/gracias.ts`: ver páginas. `ts/playground.ts`, `ts/backoffice.ts`: solo playground. `ts/animaciones.ts`: código muerto.
- Cada página carga sus scripts con `<script defer>`. El `<head>` tiene un script inline que agrega `html.js` (y las clases de temporada, §8).
- Todo respeta `prefers-reduced-motion`.

### Formularios (los dos son reales: no los envíes en pruebas)

- **Contacto**: POST form-urlencoded a un Google Apps Script (`URL_ENVIO` en `ts/contacto.ts`) que agrega una fila en la pestaña "Contacto" de un Google Sheets y responde `{ok:true|false}`. Campo trampa `website` contra bots. El código del Apps Script está en Google (proyecto "Desviar Preguntas"), no en el repo. Para probar animaciones de éxito, simula agregando la clase `exito` a `.form-feedback` desde la consola.
- **Solicita información**: Tally (servicio externo) guarda los datos.

### Analítica

Solo **Mixpanel**, con un snippet en el `<head>` de cada página. **Privacidad:** no se graban sesiones (`record_sessions_percent: 0`) y nunca se envían datos personales (ni `identify` con el correo). Si cambias qué se recopila o agregas un servicio externo, actualiza `privacidad.html`. Envuelve toda llamada de analítica en `try` (un bloqueador no debe romper la redirección de Tally). GA4 y Contentsquare se quitaron a propósito. Ojo: antes del snippet hay un comentario que contiene el texto `</head>`; si un script parte una página en `</head>`, usa la **última** aparición.

## 4. Sistema de diseño v2 (reglas que el usuario pidió)

- **Colores, fuentes, tamaños, espacios, radios, sombras y easings solo en `css/v2/tokens.css`.** Nunca un color o `rgba` suelto en otro archivo: crea un token.
- Marca: `--brand` #213a8e (azul del logo) se usa de forma uniforme mediante `--accent*` y `--surface-dark`. `--ink` #030541 solo para texto. `--violet` reservado para BDA. `--mint` #2ec58d como acento secundario. Colores por programa: `--fs-*`, `--ds-*`, `--bda-*`. Fuentes: Inter Tight (títulos) + Inter (texto).
- **Caché de CSS**: las páginas enlazan `css/site.css?v=AAAA-MM-DD` y cada `@import` de `site.css` lleva el mismo `?v=`. **Cada vez que cambies CSS, sube esa fecha en todas las páginas y en `site.css`.**
- Reutiliza componentes antes de escribir CSS nuevo: `.section` (`--paper-2`, `--brand`), `.section-head`, `.wrap`, `.btn` (`--ghost`, `--light`, `--outline-light`, `--lg`, `--block`), `.eyebrow`, `.mark`, `.chip`, `.accordion`, `.numbered` (lista editorial 01/02…), `.form`/`.field`, `.cta-panel`, `.wa-float`, `.photo-caption`.
- Íconos: sprite `img/icons.svg` → `<svg width="24" height="24"><use href="img/icons.svg#i-arrow"/></svg>` (deja `width`/`height`). Logos de tecnologías `#t-*` (Simple Icons, CC0), colores `--logo-*` con `.tech-card--<slug>`. La marquesina del inicio lista la unión de las tecnologías de los tres programas.
- **Prohibido por el usuario**:
  - franjas o bordes de color en un costado de bloques (borde superior/izquierdo de tarjetas, listas, beneficios);
  - badges tipo píldora con punto que late;
  - tarjetas flotantes con ícono en círculo;
  - "feature cards" (caja de color con cuadrito de ícono arriba): usa `.numbered`;
  - stickers sobre fotos (usa `.photo-caption` debajo);
  - texturas de fondo (el fondo de letras "Coding Bootcamp" se quitó; `.has-pattern` ya no pinta nada);
  - tema oscuro / selector de tema.
- **Consistencia**: toda página empieza con un hero sobre `--paper`; las secciones alternan `--paper` / `.section--paper-2`, con bandas azules (`.section--brand`, `.cta-panel`) para destacar; las páginas de contenido terminan con un `.cta-panel` antes del footer. **Solo lo clicable reacciona al hover** (sube `translateY(-4px)` + `--shadow-m`, igual en `:focus-visible`); tarjetas no clicables (equipo, logos, pasos) sin hover.
- Barra promo animada (`.promo-bar`) sobre el nav: altura `--promo-h`; lo que se desplace por el header fijo usa `--top-offset`, no `--header-h`. Sin fechas en sus textos. Tiene **dos copias** (`.promo-group`): edita las dos.

## 5. Contenido: qué no inventar y qué no volver a poner

- Los textos salen de los brochures 2026 (`docs/*.pdf`, no versionados), del sitio viejo o del usuario. **No inventes** biografías, cifras, fechas, precios ni respuestas de FAQ. Si falta un dato, pregúntalo.
- **Quitado a pedido (2026-11-26), no volver a agregar**: precios, formas/planes de pago, descuentos, financiamiento, listas de instructores, botones "Descargar brochure" (la carpeta `brochures/` se borró), grupo "Pagos" de la FAQ, campaña Winners, banner Early Bird, galería de YouTube de relleno, chatbot Jelou. Los pasos de admisión se quedan, sin precio.
- No uses logos de empresas como "aliados" ni badges de certificación (solo los certificados pueden mostrarlos). No uses el logo de Scrum.org.
- SEO: las páginas públicas nuevas necesitan `canonical`, `og:url` con el dominio de producción, una entrada en `sitemap.xml` y agregarse a la lista `files` de `scripts/build-dist.mjs` (si no, no se despliegan).

## 6. Flujo de trabajo, ramas y despliegue

```
rama develop ──push──► GitHub Actions "Deploy staging"
                        ├─ revisa que js/ esté compilado y el layout sincronizado
                        └─ actualiza https://landing-staging.codingbootcampslatam.com
                           (por SSH; el servidor hace git fetch + reset --hard origin/develop
                            y sirve la raíz del repo tal cual)

PR develop → master ──merge──► "Deploy production"
                        ├─ mismas revisiones + npm run build:dist
                        └─ force-push de dist/ como rama "produccion" (un solo commit)
servidor ESPOL (solo accesible por la VPN de ESPOL)
   un cron trae "produccion" cada 5 min con scripts/actualizar-produccion.sh y actualiza el sitio
```

Pasos de cada cambio:

1. Trabaja en `develop` (o en una rama que entre a `develop` por PR).
2. Edita, y luego: `npm run build` → `npm run contenido` → (si tocaste CSS, sube el `?v=`) → `npm run build:dist` para comprobar que compila.
3. Verifica en el navegador (escritorio y, si puedes, móvil; consola sin errores).
4. Commit con mensaje descriptivo en inglés (estilo del historial: `Plain backgrounds: remove the lettering texture`). Commitea siempre el `js/` compilado y el HTML sincronizado, o el workflow de staging falla.
5. `git push origin develop` y espera al workflow (`gh run watch`). Revisa staging.
6. **A producción solo cuando el usuario lo pide** ("pásalo a producción", "mándalo a producción"): `gh pr create --base master --head develop ...` y `gh pr merge --merge`. Luego espera el workflow de producción y comprueba que https://bootcamps.espol.edu.ec/ sirve el cambio (el servidor tarda hasta ~5 min en traerlo).

Verificar sin acceso al servidor: `curl -s https://bootcamps.espol.edu.ec/ | grep <algo-nuevo>`.

## 7. Permisos: qué puedes hacer y qué no

**Puedes, sin preguntar:**
- Leer y editar cualquier archivo del repo; compilar; levantar servidores locales; abrir las páginas en un navegador.
- Hacer commit y push a `develop` cuando el usuario pidió el cambio.
- Usar `gh` (ya autenticado en esta PC) para ver workflows, crear PRs.

**Solo si el usuario lo pide explícitamente:**
- Crear y hacer merge del PR `develop → master` (eso publica en producción).
- Borrar carpetas o archivos de contenido (imágenes, PDFs, páginas).
- Cambiar textos institucionales, datos de programas, números de contacto.

**Nunca:**
- Hacer commit a la rama `produccion` a mano, ni push directo a `master`.
- Commitear `dist/`, `.env`, credenciales o `docs/*.pdf`.
- Enviar los formularios reales (contacto / Tally) para probar.
- Tocar el servidor de producción: solo es accesible por la VPN de ESPOL y lo administra el usuario. **Este repositorio es público**: no escribas aquí IP, usuarios, rutas ni configuración de los servidores, ni credenciales. Esas notas las guarda el usuario fuera del repo; si las necesitas, pídeselas.
- Cambiar el Apps Script de Google ni el formulario de Tally (viven fuera del repo).
- Volver a poner lo listado en §5 como quitado.

Staging (nginx) bloquea `.git*`, `ts/`, `docs/`, `scripts/`, `node_modules/`, `*.md` y `*.json`. Si creas una carpeta nueva con contenido no público, hay que agregar una regla en ese servidor (pídeselo al usuario).

## 8. Temporada navideña (temporal: 1 dic – 6 ene, hora de Ecuador)

- El script inline del `<head>` de **cada página** agrega clases a `<html>` según la fecha (UTC−5): `navidad` (1 dic–6 ene), `anoviejo` (26 dic–6 ene), `nochebuena` (24–25 dic), `findeano` (31 dic), `anonuevo` (1–2 ene). Vista previa cualquier día: `?navidad=1|anoviejo|nochebuena|findeano|anonuevo`.
- `css/v2/navidad.css` oculta todo lo de temporada fuera de esas fechas. Colores en tokens `--xmas-*`.
- `initNavidad()` en `ts/sitio.ts`: guirnalda de luces bajo el header (`[data-guirnalda]` sirve en cualquier lugar), gorros de Papá Noel en el logo y en WhatsApp, nieve en canvas (hero del inicio y `[data-nieve]`), fuegos artificiales en el hero el 1–2 ene, cuenta regresiva en la barra el 31 dic (`[data-cuenta-2027]`), contador "días para 2027" como quinta cifra del inicio (`initContadorAnio`), cajas de regalo que se abren (`abrirRegalos`: al final de cada camino en Programas con la Macro Credencial, y `[data-regalo]` en gracias), sobre que vuela al enviar bien el contacto (`initSobre`), quema del Año Viejo (Mixpanel "Navidad: año viejo quemado").
- Bloques en HTML: `.navidad-only` (se ven en temporada), `.navidad-hide` (se ocultan en temporada), `.anoviejo-only`; en el inicio "Elige tu esfera", "Propósito 2027" (árbol de código) y "Quema tu Año Viejo"; saludo del equipo en Nosotros (`.saludo-equipo`); 404 "Este regalo no está bajo el árbol". Barra promo: `.promo-normal`, `.promo-navidad`, `.promo-nochebuena`, `.promo-findeano` (en las dos copias).
- **El año "2027" está escrito a mano** en los textos de temporada: actualízalo cada año.
- Pendiente con datos del usuario: fechas de vacaciones, inicio de la próxima cohorte, número de bootcampers 2026, grupo "Fin de año" en la FAQ.
- Para eliminarla: borrar `navidad.css` y su `@import`, `initNavidad()` y sus ayudantes, los bloques `.navidad-only`/`.anoviejo-only`, los ítems `.promo-navidad|nochebuena|findeano`, los spans `.navidad-hide`, los tokens `--xmas-*` y el chequeo de fecha del `<head>` (dejar `c.add("js")`).

## 9. Cómo trabajar con el usuario

- Responde en español, claro y directo; primero qué se hizo y dónde se ve, luego detalles y lo que quedó pendiente.
- Si un pedido es visual, verifica en navegador antes de decir que está listo; si no pudiste probar algo (p. ej. móvil), dilo.
- Si algo necesita datos que no tienes, implementa lo demás y lista lo que falta.
- Cuando termines un cambio en `develop`, pregunta si lo quiere en producción; no lo publiques por tu cuenta.
- Si cambias la arquitectura, reglas o flujos, actualiza este archivo y `CLAUDE.md`.
