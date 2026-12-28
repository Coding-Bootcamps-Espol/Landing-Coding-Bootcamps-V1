"use strict";
/* Comportamiento compartido del rediseño: navegación, encabezado, efectos
   (aparición al hacer scroll, contadores, inclinación 3D), carrusel de
   testimonios y analítica. Cada función revisa que existan sus elementos,
   así el mismo archivo sirve para cualquier página. */
(function () {
    "use strict";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    /* ── Menú móvil ── */
    function initNav() {
        const toggle = document.getElementById("nav-toggle");
        const nav = document.getElementById("main-nav");
        if (!(toggle instanceof HTMLButtonElement) || !nav)
            return;
        const navToggle = toggle;
        const mainNav = nav;
        function setOpen(open) {
            mainNav.dataset.open = String(open);
            navToggle.setAttribute("aria-expanded", String(open));
            navToggle.setAttribute("aria-label", open ? "Cerrar menú de navegación" : "Abrir menú de navegación");
            document.body.style.overflow = open ? "hidden" : "";
        }
        navToggle.addEventListener("click", function () {
            setOpen(mainNav.dataset.open !== "true");
        });
        mainNav.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", function () { setOpen(false); });
        });
        document.addEventListener("keydown", function (e) {
            if (mainNav.dataset.open !== "true")
                return;
            if (e.key === "Escape") {
                setOpen(false);
                navToggle.focus();
                return;
            }
            if (e.key === "Tab") {
                const focusable = [navToggle, ...Array.from(mainNav.querySelectorAll("a, button"))];
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                }
                else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
    }
    /* ── Encabezado con fondo al hacer scroll ── */
    function initHeader() {
        const header = document.getElementById("site-header");
        if (!header)
            return;
        const siteHeader = header;
        function update() {
            siteHeader.classList.toggle("is-scrolled", window.scrollY > 12);
        }
        update();
        window.addEventListener("scroll", update, { passive: true });
    }
    /* ── Contadores animados ── */
    function animateCount(el) {
        const target = Number(el.dataset.count);
        if (Number.isNaN(target))
            return;
        if (reduceMotion.matches) {
            el.textContent = String(target);
            return;
        }
        const duration = 1400;
        const start = performance.now();
        function frame(now) {
            const t = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            el.textContent = String(Math.round(target * eased));
            if (t < 1)
                requestAnimationFrame(frame);
        }
        el.textContent = "0";
        requestAnimationFrame(frame);
    }
    /* ── Aparición al hacer scroll (y disparo de contadores) ── */
    function initReveal() {
        const targets = document.querySelectorAll("[data-reveal], [data-reveal-line], [data-count]");
        if (!("IntersectionObserver" in window)) {
            targets.forEach(function (el) { el.classList.add("is-visible"); });
            return;
        }
        const observer = new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting)
                    return;
                const el = entry.target;
                el.classList.add("is-visible");
                if (el.dataset.count !== undefined)
                    animateCount(el);
                obs.unobserve(el);
            });
        }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
        targets.forEach(function (el) { observer.observe(el); });
    }
    /* ── Inclinación 3D de tarjetas con el mouse ── */
    function initTilt() {
        if (!finePointer.matches || reduceMotion.matches)
            return;
        document.querySelectorAll("[data-tilt]").forEach(function (card) {
            const maxDeg = 7;
            card.addEventListener("pointermove", function (e) {
                const rect = card.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width;
                const y = (e.clientY - rect.top) / rect.height;
                card.classList.add("is-tilting");
                card.style.setProperty("--ry", ((x - 0.5) * 2 * maxDeg).toFixed(2) + "deg");
                card.style.setProperty("--rx", ((0.5 - y) * 2 * maxDeg).toFixed(2) + "deg");
                card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
                card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
            });
            card.addEventListener("pointerleave", function () {
                card.classList.remove("is-tilting");
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        });
    }
    /* ── Carrusel de testimonios (con avance automático) ── */
    function initCarousel() {
        const trackEl = document.getElementById("carousel-track");
        const carouselEl = document.querySelector(".carousel");
        if (!trackEl || !carouselEl)
            return;
        const track = trackEl;
        const carousel = carouselEl;
        const slides = Array.from(track.querySelectorAll(".testimonial-slide"));
        const dots = Array.from(document.querySelectorAll(".carousel-dot"));
        const status = document.getElementById("carousel-status");
        const total = slides.length;
        if (total === 0)
            return;
        let current = 0;
        let timer;
        function goTo(index) {
            current = (index + total) % total;
            track.style.transform = "translateX(-" + current * 100 + "%)";
            slides.forEach(function (slide, i) { slide.setAttribute("aria-hidden", String(i !== current)); });
            dots.forEach(function (dot, i) {
                const active = i === current;
                dot.setAttribute("aria-selected", String(active));
                if (active)
                    dot.setAttribute("aria-current", "true");
                else
                    dot.removeAttribute("aria-current");
            });
            if (status)
                status.textContent = "Testimonio " + (current + 1) + " de " + total;
        }
        function stop() { window.clearInterval(timer); }
        function start() {
            stop();
            if (!reduceMotion.matches)
                timer = window.setInterval(function () { goTo(current + 1); }, 7000);
        }
        document.getElementById("carousel-prev")?.addEventListener("click", function () { goTo(current - 1); start(); });
        document.getElementById("carousel-next")?.addEventListener("click", function () { goTo(current + 1); start(); });
        dots.forEach(function (dot) {
            dot.addEventListener("click", function () { goTo(Number(dot.dataset.index)); start(); });
        });
        carousel.addEventListener("keydown", function (e) {
            if (e.key === "ArrowLeft") {
                e.preventDefault();
                goTo(current - 1);
            }
            if (e.key === "ArrowRight") {
                e.preventDefault();
                goTo(current + 1);
            }
        });
        carousel.addEventListener("pointerenter", stop);
        carousel.addEventListener("pointerleave", start);
        carousel.addEventListener("focusin", stop);
        carousel.addEventListener("focusout", start);
        start();
    }
    /* ── Menú que resalta la sección visible ([data-scrollspy] con enlaces #ancla) ── */
    /* ── Franja de tecnologías: botones para adelantar o retroceder ── */
    function initMarqueeControls() {
        const buttons = document.querySelectorAll("[data-marquee-step]");
        const marquee = document.querySelector(".tech-rows .marquee");
        const track = marquee?.querySelector(".marquee-track");
        if (!buttons.length || !marquee || !track)
            return;
        const box = marquee;
        const strip = track;
        let tween = 0;
        function step(dir) {
            const distance = box.clientWidth * 0.6 * dir;
            const anim = strip.getAnimations()[0];
            // Sin animación (movimiento reducido): la franja se desplaza como un scroll normal.
            if (!anim || reduceMotion.matches) {
                box.scrollBy({ left: distance, behavior: "smooth" });
                return;
            }
            const total = Number(anim.effect?.getTiming().duration);
            const loop = strip.scrollWidth / 2; // la franja lleva dos copias del grupo
            if (!total || !loop)
                return;
            const from = Number(anim.currentTime);
            const delta = (distance / loop) * total;
            const start = performance.now();
            cancelAnimationFrame(tween);
            const frame = function (now) {
                const t = Math.min((now - start) / 450, 1);
                const eased = 1 - Math.pow(1 - t, 3);
                anim.currentTime = (((from + delta * eased) % total) + total) % total;
                if (t < 1)
                    tween = requestAnimationFrame(frame);
            };
            tween = requestAnimationFrame(frame);
        }
        buttons.forEach(function (btn) {
            btn.addEventListener("click", function () {
                step(Number(btn.dataset.marqueeStep) || 1);
            });
        });
    }
    /* ── Buscador de preguntas frecuentes ──
       Filtra mientras se escribe (sin importar tildes ni mayúsculas), oculta los
       temas sin resultados y abre las respuestas cuando quedan pocas. */
    function initFaqSearch() {
        const box = document.querySelector("[data-faq-search]");
        const input = box?.querySelector("input");
        if (!box || !input)
            return;
        const field = input;
        box.hidden = false;
        const groups = Array.from(document.querySelectorAll(".faq-group"));
        const status = document.querySelector(".faq-status");
        const empty = document.querySelector(".faq-empty");
        const term = document.querySelector("[data-faq-term]");
        const normalize = function (text) {
            return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
        };
        const items = groups.map(function (group) {
            return Array.from(group.querySelectorAll("details")).map(function (details) {
                return { details: details, text: normalize(details.textContent || "") };
            });
        });
        function filter() {
            const words = normalize(field.value.trim()).split(/\s+/).filter(Boolean);
            let total = 0;
            groups.forEach(function (group, g) {
                let shown = 0;
                items[g].forEach(function (item) {
                    const match = words.every(function (w) { return item.text.includes(w); });
                    item.details.hidden = !match;
                    // Cierra lo que abrió una búsqueda anterior
                    if (item.details.dataset.autoOpen) {
                        item.details.open = false;
                        delete item.details.dataset.autoOpen;
                    }
                    if (match)
                        shown++;
                });
                group.hidden = shown === 0;
                document.querySelector('.faq-index a[href="#' + group.id + '"]')?.classList.toggle("is-empty", shown === 0);
                total += shown;
            });
            // Con pocos resultados, muestra las respuestas directamente
            if (words.length && total <= 3) {
                items.flat().forEach(function (item) {
                    if (!item.details.hidden && !item.details.open) {
                        item.details.open = true;
                        item.details.dataset.autoOpen = "1";
                    }
                });
            }
            if (status)
                status.textContent = words.length && total ? total + (total === 1 ? " pregunta encontrada" : " preguntas encontradas") : "";
            if (empty)
                empty.hidden = !words.length || total > 0;
            groups[0]?.parentElement?.classList.toggle("is-searching", words.length > 0);
            if (term)
                term.textContent = "“" + field.value.trim() + "”";
        }
        field.addEventListener("input", filter);
        field.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && field.value) {
                field.value = "";
                filter();
            }
        });
    }
    /* ── Galería (cohortes y eventos): filtro y foto ampliada ──
       Sin JS se ven todos los álbumes y cada foto se abre como enlace. */
    function initCohortes() {
        const listas = Array.from(document.querySelectorAll("[data-cohortes]"));
        if (listas.length === 0)
            return;
        const filtros = document.querySelector("[data-cohortes-filtros]");
        const estado = document.querySelector("[data-cohortes-estado]");
        const botones = Array.from(filtros?.querySelectorAll("[data-filtro]") || []);
        if (filtros)
            filtros.hidden = botones.length === 0;
        botones.forEach(function (boton) {
            boton.addEventListener("click", function () {
                let visibles = 0;
                botones.forEach(function (b) { b.setAttribute("aria-pressed", String(b === boton)); });
                listas.forEach(function (lista) {
                    let enLista = 0;
                    lista.querySelectorAll(".cohorte").forEach(function (c) {
                        c.hidden = Boolean(boton.dataset.filtro) && c.dataset.programa !== boton.dataset.filtro;
                        if (!c.hidden)
                            enLista++;
                    });
                    const seccion = lista.closest("section");
                    if (seccion)
                        seccion.hidden = Boolean(boton.dataset.filtro) && enLista === 0;
                    visibles += enLista;
                });
                if (estado)
                    estado.textContent = visibles + (visibles === 1 ? " resultado" : " resultados");
            });
        });
        // "Ver las N fotos": cambia el mosaico por todas las fotos de la subsección.
        document.querySelectorAll(".album-seccion").forEach(function (seccion) {
            const boton = seccion.querySelector(".album-ver");
            const fotos = seccion.querySelector(".album-fotos");
            if (!boton || !fotos)
                return;
            const texto = boton.textContent;
            seccion.querySelectorAll("[data-ver-todas]").forEach(function (b) {
                b.addEventListener("click", function () {
                    const abierta = fotos.classList.toggle("is-abierta");
                    boton.setAttribute("aria-expanded", String(abierta));
                    boton.textContent = abierta ? "Ver menos" : texto;
                    if (b !== boton)
                        boton.focus({ preventScroll: true });
                });
            });
        });
        const visor = document.createElement("dialog");
        if (typeof visor.showModal !== "function")
            return;
        visor.className = "visor";
        visor.setAttribute("aria-label", "Foto o video ampliado");
        visor.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure>' +
            '<button class="carousel-btn visor-cerrar" type="button" aria-label="Cerrar" autofocus><span aria-hidden="true">×</span></button>' +
            '<div class="visor-pasos"><button class="carousel-btn" type="button" data-paso="-1" aria-label="Anterior"><svg width="24" height="24" aria-hidden="true"><use href="img/icons.svg#i-arrow-left"/></svg></button>' +
            '<button class="carousel-btn" type="button" data-paso="1" aria-label="Siguiente"><svg width="24" height="24" aria-hidden="true"><use href="img/icons.svg#i-arrow"/></svg></button></div>';
        document.body.appendChild(visor);
        const imagen = visor.querySelector("img");
        const pie = visor.querySelector("figcaption");
        const pasos = visor.querySelector(".visor-pasos");
        let grupo = [];
        let actual = 0;
        function quitarVideo() { visor.querySelector("iframe")?.remove(); }
        function mostrar(i) {
            actual = (i + grupo.length) % grupo.length;
            const enlace = grupo[actual];
            const video = enlace.dataset.video;
            const texto = enlace.dataset.titulo || enlace.querySelector("img")?.alt || "";
            quitarVideo();
            imagen.hidden = Boolean(video);
            if (video) {
                // El reproductor se crea al abrirlo: antes de eso no se carga nada de YouTube.
                const marco = document.createElement("iframe");
                marco.className = "visor-video" + ("vertical" in enlace.dataset ? " visor-video--vertical" : "");
                marco.title = texto;
                marco.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
                marco.allowFullscreen = true;
                marco.referrerPolicy = "strict-origin-when-cross-origin";
                marco.src = "https://www.youtube-nocookie.com/embed/" + video + "?autoplay=1&rel=0&playsinline=1";
                pie.before(marco);
            }
            else {
                imagen.src = enlace.href;
                imagen.alt = texto;
            }
            pie.textContent = texto;
            pasos.hidden = grupo.length < 2;
        }
        document.addEventListener("click", function (e) {
            const enlace = e.target.closest("a[data-foto]");
            if (!enlace || e.ctrlKey || e.metaKey || e.shiftKey)
                return;
            e.preventDefault();
            grupo = Array.from(enlace.closest(".album-seccion").querySelectorAll("a[data-foto]"));
            mostrar(grupo.indexOf(enlace));
            visor.showModal();
        });
        visor.addEventListener("click", function (e) {
            const paso = e.target.closest("[data-paso]");
            if (paso)
                mostrar(actual + Number(paso.dataset.paso));
            else if (e.target === visor || e.target.closest(".visor-cerrar"))
                visor.close();
        });
        visor.addEventListener("close", quitarVideo);
        visor.addEventListener("keydown", function (e) {
            if (e.key === "ArrowLeft")
                mostrar(actual - 1);
            if (e.key === "ArrowRight")
                mostrar(actual + 1);
        });
    }
    function initScrollspy() {
        document.querySelectorAll("[data-scrollspy]").forEach(function (nav) {
            const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
            const pairs = links
                .map(function (link) {
                return [link, document.getElementById(link.hash.slice(1))];
            })
                .filter(function (pair) { return pair[1] !== null; });
            if (pairs.length === 0 || !("IntersectionObserver" in window))
                return;
            const observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting)
                        return;
                    pairs.forEach(function (pair) {
                        const active = pair[1] === entry.target;
                        pair[0].classList.toggle("is-active", active);
                        if (active)
                            pair[0].setAttribute("aria-current", "true");
                        else
                            pair[0].removeAttribute("aria-current");
                    });
                });
            }, { rootMargin: "-45% 0px -50% 0px" });
            pairs.forEach(function (pair) { observer.observe(pair[1]); });
        });
    }
    /* ── Pestañas ([data-tabs] con botones role="tab" y paneles role="tabpanel") ──
       Muestra un panel a la vez, soporta flechas/Inicio/Fin y abre el panel
       indicado en la URL (#id), así funcionan los enlaces desde otras páginas. */
    function initTabs() {
        document.querySelectorAll("[data-tabs]").forEach(function (root) {
            const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
            if (tabs.length === 0)
                return;
            function panelOf(tab) {
                return document.getElementById(tab.getAttribute("aria-controls") || "");
            }
            // Indicador deslizante opcional (.prog-seg-thumb) que se mueve al tab elegido
            const thumb = root.querySelector(".prog-seg-thumb");
            function moveThumb(tab) {
                if (!thumb)
                    return;
                thumb.style.setProperty("--x", tab.offsetLeft + "px");
                thumb.style.setProperty("--w", tab.offsetWidth + "px");
                thumb.className = "prog-seg-thumb program--" + (tab.dataset.program || "");
                thumb.parentElement?.classList.add("is-ready");
            }
            window.addEventListener("resize", function () {
                const current = tabs.find(function (t) { return t.getAttribute("aria-selected") === "true"; });
                if (current)
                    moveThumb(current);
            });
            function select(tab, opts) {
                tabs.forEach(function (t) {
                    const on = t === tab;
                    t.setAttribute("aria-selected", String(on));
                    t.tabIndex = on ? 0 : -1;
                    const panel = panelOf(t);
                    if (!panel)
                        return;
                    panel.hidden = !on;
                    panel.classList.toggle("is-active", on);
                    if (on && !reduceMotion.matches) {
                        panel.classList.remove("is-entering");
                        void panel.offsetWidth;
                        panel.classList.add("is-entering");
                    }
                });
                moveThumb(tab);
                if (opts.focus)
                    tab.focus();
                if (opts.updateHash)
                    history.replaceState(null, "", "#" + (tab.getAttribute("aria-controls") || ""));
                if (opts.scroll)
                    root.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
            }
            tabs.forEach(function (tab, i) {
                tab.addEventListener("click", function () { select(tab, { updateHash: true }); });
                tab.addEventListener("keydown", function (e) {
                    let next = -1;
                    if (e.key === "ArrowRight")
                        next = (i + 1) % tabs.length;
                    else if (e.key === "ArrowLeft")
                        next = (i - 1 + tabs.length) % tabs.length;
                    else if (e.key === "Home")
                        next = 0;
                    else if (e.key === "End")
                        next = tabs.length - 1;
                    if (next >= 0) {
                        e.preventDefault();
                        select(tabs[next], { focus: true, updateHash: true });
                    }
                });
            });
            function fromHash(scroll) {
                const id = location.hash.slice(1);
                const tab = tabs.find(function (t) { return t.getAttribute("aria-controls") === id; });
                if (tab) {
                    select(tab, { scroll: scroll });
                    return;
                }
                // El ancla puede apuntar a algo dentro de un panel (p. ej. #ds-mentores):
                // abre ese panel y baja hasta el elemento.
                const target = id ? document.getElementById(id) : null;
                const panel = target ? target.closest('[role="tabpanel"]') : null;
                const owner = panel ? tabs.find(function (t) { return t.getAttribute("aria-controls") === panel.id; }) : undefined;
                if (owner && target) {
                    select(owner, {});
                    requestAnimationFrame(function () {
                        target.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
                    });
                    return;
                }
                select(tabs.find(function (t) { return t.getAttribute("aria-selected") === "true"; }) || tabs[0], {});
            }
            fromHash(true);
            window.addEventListener("hashchange", function () { fromHash(true); });
        });
    }
    /* ── Lista que se expande ([data-roster]): una fila abierta a la vez ── */
    function initRoster() {
        document.querySelectorAll("[data-roster]").forEach(function (list) {
            list.addEventListener("click", function (e) {
                const btn = e.target.closest(".roster-btn");
                if (!btn)
                    return;
                const row = btn.parentElement;
                if (!row)
                    return;
                const open = !row.classList.contains("is-open");
                list.querySelectorAll(".roster-row.is-open").forEach(function (r) {
                    r.classList.remove("is-open");
                    r.querySelector(".roster-btn")?.setAttribute("aria-expanded", "false");
                });
                if (open) {
                    row.classList.add("is-open");
                    btn.setAttribute("aria-expanded", "true");
                }
            });
        });
    }
    /* ── Analítica: clics en programas ── */
    function initProgramTracking() {
        document.querySelectorAll("[data-program-name]").forEach(function (el) {
            el.addEventListener("click", function () {
                const mp = window.mixpanel;
                if (mp && typeof mp.track === "function")
                    mp.track("program_clicked", { name: el.dataset.programName });
            });
        });
    }
    /* ── Analítica: borra la cookie anterior, que podía guardar el correo de quien envió un formulario ── */
    function borrarCookieAnterior() {
        const nombre = "mp_90519913c8cb82f1c589026d887b29a1_mixpanel";
        if (!document.cookie.includes(nombre + "="))
            return;
        // Mixpanel la guarda en el dominio principal: se prueba con cada nivel del dominio actual.
        const partes = location.hostname.split(".");
        document.cookie = nombre + "=; max-age=0; path=/";
        partes.forEach(function (_, i) {
            document.cookie = nombre + "=; max-age=0; path=/; domain=" + partes.slice(i).join(".");
        });
    }
    /* ── Analítica: botón para desactivarla en privacidad.html ── */
    function initAnaliticaOptOut() {
        const boton = document.querySelector("[data-analitica-optout]");
        const estado = document.querySelector("[data-analitica-estado]");
        if (!boton || !estado)
            return;
        boton.hidden = false;
        boton.addEventListener("click", function () {
            const mp = window.mixpanel;
            try {
                // Si la librería aún no carga (o está bloqueada), el snippet deja la orden en cola.
                mp?.opt_out_tracking?.();
                const cargada = mp?.__loaded === true;
                if (cargada && mp?.has_opted_out_tracking?.() !== true)
                    throw new Error("sin confirmar");
                estado.textContent = cargada
                    ? "Listo: desactivamos la analítica en este navegador."
                    : "La analítica no está activa en este navegador en este momento.";
            }
            catch {
                estado.textContent = "No pudimos desactivarla. Escríbenos o activa el bloqueo de rastreadores de tu navegador.";
            }
        });
    }
    /* ── Temporada navideña (temporal, 1 dic – 6 ene) ──
       El script del <head> pone html.navidad / html.anoviejo según la fecha (o ?navidad=1).
       Aquí se agregan las piezas decorativas: guirnalda, gorritos, nieve y el Año Viejo.
       Estilos en css/v2/navidad.css. */
    const SVG_NS = "http://www.w3.org/2000/svg";
    const GORRO = '<svg viewBox="0 0 40 32" aria-hidden="true"><path class="gorro-tela" d="M3 24 Q8 4 28 5 Q36 6 37 14 Q30 11 27 24 Z"/>' +
        '<path class="gorro-sombra" d="M27 24 Q30 11 37 14 Q33 13 30 24 Z"/><rect class="gorro-borde" x="1" y="20" width="30" height="8" rx="4"/>' +
        '<circle class="gorro-pompon" cx="36.5" cy="15" r="3.8"/></svg>';
    function trackNavidad(evento, props = {}) {
        try {
            const mp = window.mixpanel;
            if (mp && typeof mp.track === "function")
                mp.track(evento, props);
        }
        catch {
            // Un tracker bloqueado no debe romper nada.
        }
    }
    // Dibuja una guirnalda de focos que ocupa todo el ancho de `contenedor` y se redibuja al cambiar el tamaño.
    function dibujarGuirnalda(contenedor) {
        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("class", "guirnalda");
        svg.setAttribute("aria-hidden", "true");
        contenedor.appendChild(svg);
        function dibujar() {
            const ancho = contenedor.clientWidth;
            const paso = ancho < 600 ? 44 : 58;
            const tramos = Math.ceil(ancho / paso);
            let cable = "M0 2";
            let focos = "";
            for (let i = 0; i < tramos; i++) {
                const x = i * paso;
                cable += ` Q${x + paso / 2} 22 ${x + paso} 2`;
                const cx = x + paso / 2;
                focos +=
                    `<rect class="guirnalda-casquillo" x="${cx - 2.5}" y="11" width="5" height="5" rx="1"/>` +
                        `<ellipse class="guirnalda-foco c${i % 4}" cx="${cx}" cy="21" rx="4.2" ry="6" style="animation-delay:${((i * 7) % 5) * 0.4}s"/>`;
            }
            svg.setAttribute("width", String(ancho));
            svg.innerHTML = `<path class="guirnalda-cable" d="${cable}"/>${focos}`;
        }
        dibujar();
        let espera = 0;
        window.addEventListener("resize", function () {
            window.clearTimeout(espera);
            espera = window.setTimeout(dibujar, 150);
        });
    }
    function initGuirnaldas() {
        const header = document.getElementById("site-header");
        if (header)
            dibujarGuirnalda(header);
        // Galería del inicio: cordón con luces sobre las fotos
        const galeria = document.querySelector(".gallery");
        if (galeria) {
            const luces = document.createElement("div");
            luces.className = "gallery-luces";
            luces.setAttribute("data-guirnalda", "");
            galeria.before(luces);
        }
        document.querySelectorAll("[data-guirnalda]").forEach(dibujarGuirnalda);
    }
    function initGorros() {
        const marcas = [[".site-header .brand", "gorro--logo"], [".wa-float", "gorro--wa"]];
        marcas.forEach(function ([selector, clase]) {
            const el = document.querySelector(selector);
            if (!el)
                return;
            const gorro = document.createElement("span");
            gorro.className = "gorro " + clase;
            gorro.innerHTML = GORRO;
            el.appendChild(gorro);
        });
    }
    // Fecha de hoy en Ecuador (UTC-5) y el próximo 1 de enero a medianoche de Ecuador.
    function hoyEcuador() { return new Date(Date.now() - 5 * 3600000); }
    function proximoAnio() {
        const h = hoyEcuador();
        return h.getUTCMonth() === 11 ? h.getUTCFullYear() + 1 : h.getUTCFullYear();
    }
    function medianocheAnioNuevo() { return Date.UTC(proximoAnio(), 0, 1, 5, 0, 0); }
    // Lienzo animado que cubre `caja`: nieve o fuegos artificiales. Se pausa fuera de pantalla.
    function animarLienzo(caja, modo, colores) {
        const canvas = document.createElement("canvas");
        canvas.className = "nieve";
        canvas.setAttribute("aria-hidden", "true");
        caja.prepend(canvas);
        const ctx = canvas.getContext("2d");
        if (!ctx)
            return;
        let puntos = [];
        let ancho = 0;
        let alto = 0;
        const azar = (a, b) => a + Math.random() * (b - a);
        const color = () => colores[Math.floor(Math.random() * colores.length)];
        function copo(y) {
            return { x: azar(0, ancho), y: y ?? azar(0, alto), r: azar(1.6, 4.4), vx: 0, vy: azar(0.25, 0.85), vida: azar(0, 6.28), color: color() };
        }
        function explosion() {
            const cx = azar(ancho * 0.15, ancho * 0.85);
            const cy = azar(alto * 0.12, alto * 0.5);
            const c = color();
            for (let i = 0; i < 46; i++) {
                const ang = (i / 46) * 6.283;
                const vel = azar(1.2, 3.4);
                puntos.push({ x: cx, y: cy, r: azar(1.4, 2.6), vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, vida: 1, color: c });
            }
        }
        function medir() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            ancho = caja.clientWidth;
            alto = caja.clientHeight;
            canvas.width = ancho * dpr;
            canvas.height = alto * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (modo === "nieve" && !puntos.length)
                puntos = Array.from({ length: Math.round(Math.min(90, ancho / 9)) }, function () { return copo(); });
        }
        function pintar() {
            ctx.clearRect(0, 0, ancho, alto);
            puntos.forEach(function (p) {
                ctx.globalAlpha = modo === "nieve" ? 0.5 + p.r / 9 : Math.max(p.vida, 0);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, 6.283);
                ctx.fill();
            });
        }
        let activo = false;
        let siguiente = 0;
        function cuadro(t) {
            if (!activo)
                return;
            if (modo === "nieve") {
                puntos.forEach(function (p) {
                    p.vida += 0.012;
                    p.y += p.vy;
                    p.x += Math.sin(p.vida) * 0.35;
                    if (p.y > alto + 5)
                        Object.assign(p, copo(-5));
                });
            }
            else {
                if (t > siguiente) {
                    explosion();
                    siguiente = t + azar(500, 1100);
                }
                puntos.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.035; p.vida -= 0.012; });
                puntos = puntos.filter(function (p) { return p.vida > 0; });
            }
            pintar();
            requestAnimationFrame(cuadro);
        }
        medir();
        if (modo === "fuegos" && reduceMotion.matches) {
            explosion();
            puntos.forEach(function (p) { p.x += p.vx * 18; p.y += p.vy * 18; });
        }
        pintar();
        window.addEventListener("resize", function () { medir(); pintar(); });
        if (reduceMotion.matches || !("IntersectionObserver" in window))
            return;
        const visor = new IntersectionObserver(function (entradas) {
            const visible = entradas[0].isIntersecting;
            if (visible && !activo) {
                activo = true;
                requestAnimationFrame(cuadro);
            }
            if (!visible)
                activo = false;
        });
        visor.observe(caja);
    }
    function initNieve() {
        const css = getComputedStyle(document.documentElement);
        const token = (n) => css.getPropertyValue(n).trim();
        const html = document.documentElement.classList;
        const panel = document.querySelector(".hero-panel");
        if (panel) {
            if (html.contains("anonuevo"))
                animarLienzo(panel, "fuegos", [token("--sun"), token("--mint"), token("--xmas-red"), token("--xmas-sky"), token("--white")]);
            else
                animarLienzo(panel, "nieve", [token("--white")]);
        }
        // Fondos claros (gracias, 404): copos en azul suave para que se vean
        document.querySelectorAll("[data-nieve]").forEach(function (caja) {
            animarLienzo(caja, "nieve", [token("--xmas-sky"), token("--brand-soft")]);
        });
    }
    // Cuarta cifra del inicio: días que faltan para el año nuevo. Va antes de initReveal para que se anime.
    function initContadorAnio() {
        if (!document.documentElement.classList.contains("navidad"))
            return;
        const stats = document.querySelector(".stats");
        if (!stats)
            return;
        const anio = proximoAnio();
        const faltan = Math.ceil((medianocheAnioNuevo() - Date.now()) / 86400000);
        const yaLlego = hoyEcuador().getUTCMonth() === 0;
        const copo = '<svg class="copo" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 1h2v22h-2zM1 11h22v2H1zM3.5 5l1.4-1.4 15.6 15.6-1.4 1.4zM19.1 3.6l1.4 1.4L4.9 20.6l-1.4-1.4z"/></svg>';
        const div = document.createElement("div");
        div.className = "stat stat--navidad";
        div.setAttribute("data-reveal", "");
        div.style.setProperty("--i", "4");
        div.innerHTML = yaLlego
            ? `<dt class="visually-hidden">Año nuevo</dt><dd><span class="stat-value"><span data-count="${anio}">${anio}</span>${copo}</span><p class="stat-label">¡Feliz año nuevo! Empieza hoy</p></dd>`
            : `<dt class="visually-hidden">Días para ${anio}</dt><dd><span class="stat-value"><span data-count="${faltan}">${faltan}</span>${copo}</span><p class="stat-label">${faltan === 1 ? "día" : "días"} para empezar tu ${anio}</p></dd>`;
        stats.appendChild(div);
    }
    // 31 de diciembre: cuenta regresiva en la barra superior.
    function initCuentaRegresiva() {
        const huecos = document.querySelectorAll("[data-cuenta-2027]");
        if (!huecos.length || !document.documentElement.classList.contains("findeano"))
            return;
        const dos = (n) => String(n).padStart(2, "0");
        function tic() {
            const ms = Math.max(0, medianocheAnioNuevo() - Date.now());
            const h = Math.floor(ms / 3600000);
            const m = Math.floor((ms % 3600000) / 60000);
            const s = Math.floor((ms % 60000) / 1000);
            const texto = `${h} h ${dos(m)} min ${dos(s)} s`;
            huecos.forEach(function (el) { el.textContent = texto; });
        }
        tic();
        window.setInterval(tic, 1000);
    }
    // Caja de regalo: se abre al entrar en pantalla (o enseguida en la página de gracias).
    const CAJA_REGALO = '<svg class="regalo-caja" viewBox="0 0 200 190"><g class="regalo-tapa"><path class="regalo-lazo" d="M100 40 C78 6 50 14 60 34 C66 46 88 44 100 40 Z M100 40 C122 6 150 14 140 34 C134 46 112 44 100 40 Z"/>' +
        '<rect class="regalo-tapa-caja" x="22" y="40" width="156" height="34" rx="6"/><rect class="regalo-cinta" x="90" y="40" width="20" height="34"/></g>' +
        '<rect class="regalo-cuerpo" x="34" y="76" width="132" height="108" rx="6"/><rect class="regalo-sombra" x="34" y="76" width="132" height="14"/><rect class="regalo-cinta" x="90" y="76" width="20" height="108"/></svg>';
    function abrirRegalos() {
        // Programas: el camino de módulos termina en un regalo con la Macro Credencial
        document.querySelectorAll(".road").forEach(function (road) {
            const bloque = document.createElement("div");
            bloque.className = "road-regalo";
            bloque.innerHTML =
                `<div class="regalo" data-regalo-scroll aria-hidden="true"><img class="regalo-premio" src="img/micredencial.webp" alt="" width="218" height="343" loading="lazy">${CAJA_REGALO}</div>` +
                    "<h4>Tu regalo al final del camino</h4><p>Al terminar el programa recibes la Macro Credencial ESPOL, que certifica todo lo que aprendiste.</p>";
            road.after(bloque);
        });
        const regalos = document.querySelectorAll("[data-regalo-scroll]");
        if (!("IntersectionObserver" in window) || reduceMotion.matches) {
            regalos.forEach(function (r) { r.classList.add("is-open"); });
        }
        else {
            const visor = new IntersectionObserver(function (entradas, obs) {
                entradas.forEach(function (e) {
                    if (!e.isIntersecting)
                        return;
                    window.setTimeout(function () { e.target.classList.add("is-open"); }, 250);
                    obs.unobserve(e.target);
                });
            }, { threshold: 0.6 });
            regalos.forEach(function (r) { visor.observe(r); });
        }
        // Gracias: se abre solo al cargar
        document.querySelectorAll("[data-regalo]").forEach(function (r) {
            window.setTimeout(function () { r.classList.add("is-open"); }, reduceMotion.matches ? 0 : 600);
        });
    }
    // Contacto: cuando el mensaje se envía bien, un sobre se cierra y sale volando.
    function initSobre() {
        const form = document.querySelector("#contact-form");
        const caja = document.querySelector(".form-feedback");
        if (!form || !caja || !("MutationObserver" in window))
            return;
        const vigia = new MutationObserver(function () {
            if (!caja.classList.contains("exito"))
                return;
            const boton = form.querySelector("[type=submit]") || form;
            const r = boton.getBoundingClientRect();
            const sobre = document.createElement("div");
            sobre.className = "sobre";
            sobre.setAttribute("aria-hidden", "true");
            sobre.style.left = r.left + r.width / 2 + "px";
            sobre.style.top = r.top + r.height / 2 + "px";
            sobre.innerHTML =
                '<svg viewBox="0 0 120 84"><rect class="sobre-cuerpo" x="2" y="2" width="116" height="80" rx="6"/>' +
                    '<path class="sobre-solapa" d="M4 4 L60 48 L116 4 Z"/><circle class="sobre-sello" cx="60" cy="48" r="9"/></svg>';
            document.body.appendChild(sobre);
            window.setTimeout(function () { sobre.remove(); }, 1800);
        });
        vigia.observe(caja, { attributes: true, attributeFilter: ["class"] });
    }
    function initAnoViejo() {
        const sec = document.querySelector("[data-anoviejo]");
        const form = sec?.querySelector("[data-anoviejo-form]");
        const input = sec?.querySelector("#anoviejo-excusa");
        const fin = sec?.querySelector("[data-anoviejo-fin]");
        const msg = sec?.querySelector("[data-anoviejo-msg]");
        const l1 = sec?.querySelector("[data-av-l1]");
        const l2 = sec?.querySelector("[data-av-l2]");
        if (!sec || !form || !input || !fin || !msg || !l1 || !l2)
            return;
        if (!document.documentElement.classList.contains("anoviejo"))
            return;
        // Parte la excusa en dos líneas para el cartel del monigote.
        function escribirCartel(texto) {
            const palabras = texto.split(/\s+/);
            let a = "";
            while (palabras.length && (a + " " + palabras[0]).trim().length <= 14)
                a = (a + " " + palabras.shift()).trim();
            let b = palabras.join(" ");
            if (b.length > 15)
                b = b.slice(0, 14) + "…";
            l1.textContent = a || texto.slice(0, 14);
            l2.textContent = b;
        }
        sec.querySelectorAll("[data-excusa]").forEach(function (chip) {
            chip.addEventListener("click", function () {
                input.value = chip.dataset.excusa || "";
                escribirCartel(input.value);
                input.focus();
            });
        });
        input.addEventListener("input", function () { escribirCartel(input.value.trim() || "No tengo tiempo"); });
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            const excusa = input.value.trim() || "No tengo tiempo";
            escribirCartel(excusa);
            sec.classList.add("is-burning");
            form.hidden = true;
            trackNavidad("Navidad: año viejo quemado");
            window.setTimeout(function () {
                msg.textContent = "Chao, “" + excusa + "”. El 2027 empieza sin excusas.";
                fin.hidden = false;
            }, reduceMotion.matches ? 0 : 2600);
        });
        sec.querySelector("[data-anoviejo-otra]")?.addEventListener("click", function () {
            sec.classList.remove("is-burning");
            fin.hidden = true;
            form.hidden = false;
            input.value = "";
            escribirCartel("No tengo tiempo");
            input.focus();
        });
    }
    function initNavidad() {
        if (!document.documentElement.classList.contains("navidad"))
            return;
        initGuirnaldas();
        initGorros();
        initNieve();
        initAnoViejo();
        initCuentaRegresiva();
        abrirRegalos();
        initSobre();
    }
    initContadorAnio();
    initNav();
    initHeader();
    initReveal();
    initTilt();
    initCarousel();
    initMarqueeControls();
    initFaqSearch();
    initCohortes();
    initScrollspy();
    initTabs();
    initRoster();
    initProgramTracking();
    borrarCookieAnterior();
    initAnaliticaOptOut();
    initNavidad();
})();
