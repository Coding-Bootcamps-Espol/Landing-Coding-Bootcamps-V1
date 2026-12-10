/* Comportamiento compartido del rediseño: navegación, encabezado, efectos
   (aparición al hacer scroll, contadores, inclinación 3D), carrusel de
   testimonios y analítica. Cada función revisa que existan sus elementos,
   así el mismo archivo sirve para cualquier página. */
(function (): void {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  /* ── Menú móvil ── */
  function initNav(): void {
    const toggle = document.getElementById("nav-toggle");
    const nav = document.getElementById("main-nav");
    if (!(toggle instanceof HTMLButtonElement) || !nav) return;
    const navToggle: HTMLButtonElement = toggle;
    const mainNav: HTMLElement = nav;

    function setOpen(open: boolean): void {
      mainNav.dataset.open = String(open);
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Cerrar menú de navegación" : "Abrir menú de navegación");
      document.body.style.overflow = open ? "hidden" : "";
    }

    navToggle.addEventListener("click", function (): void {
      setOpen(mainNav.dataset.open !== "true");
    });

    mainNav.querySelectorAll("a").forEach(function (link): void {
      link.addEventListener("click", function (): void { setOpen(false); });
    });

    document.addEventListener("keydown", function (e: KeyboardEvent): void {
      if (mainNav.dataset.open !== "true") return;
      if (e.key === "Escape") {
        setOpen(false);
        navToggle.focus();
        return;
      }
      if (e.key === "Tab") {
        const focusable = [navToggle, ...Array.from(mainNav.querySelectorAll<HTMLElement>("a, button"))];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ── Encabezado con fondo al hacer scroll ── */
  function initHeader(): void {
    const header = document.getElementById("site-header");
    if (!header) return;
    const siteHeader: HTMLElement = header;
    function update(): void {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 12);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ── Contadores animados ── */
  function animateCount(el: HTMLElement): void {
    const target = Number(el.dataset.count);
    if (Number.isNaN(target)) return;
    if (reduceMotion.matches) {
      el.textContent = String(target);
      return;
    }
    const duration = 1400;
    const start = performance.now();
    function frame(now: number): void {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(frame);
    }
    el.textContent = "0";
    requestAnimationFrame(frame);
  }

  /* ── Aparición al hacer scroll (y disparo de contadores) ── */
  function initReveal(): void {
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-line], [data-count]");
    if (!("IntersectionObserver" in window)) {
      targets.forEach(function (el): void { el.classList.add("is-visible"); });
      return;
    }
    const observer = new IntersectionObserver(function (entries, obs): void {
      entries.forEach(function (entry): void {
        if (!entry.isIntersecting) return;
        const el = entry.target as HTMLElement;
        el.classList.add("is-visible");
        if (el.dataset.count !== undefined) animateCount(el);
        obs.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    targets.forEach(function (el): void { observer.observe(el); });
  }

  /* ── Inclinación 3D de tarjetas con el mouse ── */
  function initTilt(): void {
    if (!finePointer.matches || reduceMotion.matches) return;
    document.querySelectorAll<HTMLElement>("[data-tilt]").forEach(function (card): void {
      const maxDeg = 7;
      card.addEventListener("pointermove", function (e: PointerEvent): void {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        card.classList.add("is-tilting");
        card.style.setProperty("--ry", ((x - 0.5) * 2 * maxDeg).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - y) * 2 * maxDeg).toFixed(2) + "deg");
        card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function (): void {
        card.classList.remove("is-tilting");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ── Carrusel de testimonios (con avance automático) ── */
  function initCarousel(): void {
    const trackEl = document.getElementById("carousel-track");
    const carouselEl = document.querySelector<HTMLElement>(".carousel");
    if (!trackEl || !carouselEl) return;
    const track: HTMLElement = trackEl;
    const carousel: HTMLElement = carouselEl;
    const slides = Array.from(track.querySelectorAll<HTMLElement>(".testimonial-slide"));
    const dots = Array.from(document.querySelectorAll<HTMLButtonElement>(".carousel-dot"));
    const status = document.getElementById("carousel-status");
    const total = slides.length;
    if (total === 0) return;
    let current = 0;
    let timer: number | undefined;

    function goTo(index: number): void {
      current = (index + total) % total;
      track.style.transform = "translateX(-" + current * 100 + "%)";
      slides.forEach(function (slide, i): void { slide.setAttribute("aria-hidden", String(i !== current)); });
      dots.forEach(function (dot, i): void {
        const active = i === current;
        dot.setAttribute("aria-selected", String(active));
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      if (status) status.textContent = "Testimonio " + (current + 1) + " de " + total;
    }

    function stop(): void { window.clearInterval(timer); }
    function start(): void {
      stop();
      if (!reduceMotion.matches) timer = window.setInterval(function (): void { goTo(current + 1); }, 7000);
    }

    document.getElementById("carousel-prev")?.addEventListener("click", function (): void { goTo(current - 1); start(); });
    document.getElementById("carousel-next")?.addEventListener("click", function (): void { goTo(current + 1); start(); });
    dots.forEach(function (dot): void {
      dot.addEventListener("click", function (): void { goTo(Number(dot.dataset.index)); start(); });
    });
    carousel.addEventListener("keydown", function (e: KeyboardEvent): void {
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
    });
    carousel.addEventListener("pointerenter", stop);
    carousel.addEventListener("pointerleave", start);
    carousel.addEventListener("focusin", stop);
    carousel.addEventListener("focusout", start);
    start();
  }

  /* ── Menú que resalta la sección visible ([data-scrollspy] con enlaces #ancla) ── */
  /* ── Franja de tecnologías: botones para adelantar o retroceder ── */
  function initMarqueeControls(): void {
    const buttons = document.querySelectorAll<HTMLButtonElement>("[data-marquee-step]");
    const marquee = document.querySelector<HTMLElement>(".tech-rows .marquee");
    const track = marquee?.querySelector<HTMLElement>(".marquee-track");
    if (!buttons.length || !marquee || !track) return;
    const box: HTMLElement = marquee;
    const strip: HTMLElement = track;
    let tween = 0;

    function step(dir: number): void {
      const distance = box.clientWidth * 0.6 * dir;
      const anim = strip.getAnimations()[0];
      // Sin animación (movimiento reducido): la franja se desplaza como un scroll normal.
      if (!anim || reduceMotion.matches) {
        box.scrollBy({ left: distance, behavior: "smooth" });
        return;
      }
      const total = Number(anim.effect?.getTiming().duration);
      const loop = strip.scrollWidth / 2; // la franja lleva dos copias del grupo
      if (!total || !loop) return;
      const from = Number(anim.currentTime);
      const delta = (distance / loop) * total;
      const start = performance.now();
      cancelAnimationFrame(tween);
      const frame = function (now: number): void {
        const t = Math.min((now - start) / 450, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        anim.currentTime = (((from + delta * eased) % total) + total) % total;
        if (t < 1) tween = requestAnimationFrame(frame);
      };
      tween = requestAnimationFrame(frame);
    }

    buttons.forEach(function (btn): void {
      btn.addEventListener("click", function (): void {
        step(Number(btn.dataset.marqueeStep) || 1);
      });
    });
  }

  /* ── Buscador de preguntas frecuentes ──
     Filtra mientras se escribe (sin importar tildes ni mayúsculas), oculta los
     temas sin resultados y abre las respuestas cuando quedan pocas. */
  function initFaqSearch(): void {
    const box = document.querySelector<HTMLElement>("[data-faq-search]");
    const input = box?.querySelector<HTMLInputElement>("input");
    if (!box || !input) return;
    const field: HTMLInputElement = input;
    box.hidden = false;
    const groups = Array.from(document.querySelectorAll<HTMLElement>(".faq-group"));
    const status = document.querySelector<HTMLElement>(".faq-status");
    const empty = document.querySelector<HTMLElement>(".faq-empty");
    const term = document.querySelector<HTMLElement>("[data-faq-term]");
    const normalize = function (text: string): string {
      return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    };
    const items = groups.map(function (group) {
      return Array.from(group.querySelectorAll<HTMLDetailsElement>("details")).map(function (details) {
        return { details: details, text: normalize(details.textContent || "") };
      });
    });

    function filter(): void {
      const words = normalize(field.value.trim()).split(/\s+/).filter(Boolean);
      let total = 0;
      groups.forEach(function (group, g): void {
        let shown = 0;
        items[g].forEach(function (item): void {
          const match = words.every(function (w): boolean { return item.text.includes(w); });
          item.details.hidden = !match;
          // Cierra lo que abrió una búsqueda anterior
          if (item.details.dataset.autoOpen) { item.details.open = false; delete item.details.dataset.autoOpen; }
          if (match) shown++;
        });
        group.hidden = shown === 0;
        document.querySelector('.faq-index a[href="#' + group.id + '"]')?.classList.toggle("is-empty", shown === 0);
        total += shown;
      });
      // Con pocos resultados, muestra las respuestas directamente
      if (words.length && total <= 3) {
        items.flat().forEach(function (item): void {
          if (!item.details.hidden && !item.details.open) { item.details.open = true; item.details.dataset.autoOpen = "1"; }
        });
      }
      if (status) status.textContent = words.length && total ? total + (total === 1 ? " pregunta encontrada" : " preguntas encontradas") : "";
      if (empty) empty.hidden = !words.length || total > 0;
      groups[0]?.parentElement?.classList.toggle("is-searching", words.length > 0);
      if (term) term.textContent = "“" + field.value.trim() + "”";
    }

    field.addEventListener("input", filter);
    field.addEventListener("keydown", function (e: KeyboardEvent): void {
      if (e.key === "Escape" && field.value) { field.value = ""; filter(); }
    });
  }

  function initScrollspy(): void {
    document.querySelectorAll<HTMLElement>("[data-scrollspy]").forEach(function (nav): void {
      const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
      const pairs = links
        .map(function (link): [HTMLAnchorElement, HTMLElement | null] {
          return [link, document.getElementById(link.hash.slice(1))];
        })
        .filter(function (pair): pair is [HTMLAnchorElement, HTMLElement] { return pair[1] !== null; });
      if (pairs.length === 0 || !("IntersectionObserver" in window)) return;
      const observer = new IntersectionObserver(function (entries): void {
        entries.forEach(function (entry): void {
          if (!entry.isIntersecting) return;
          pairs.forEach(function (pair): void {
            const active = pair[1] === entry.target;
            pair[0].classList.toggle("is-active", active);
            if (active) pair[0].setAttribute("aria-current", "true");
            else pair[0].removeAttribute("aria-current");
          });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      pairs.forEach(function (pair): void { observer.observe(pair[1]); });
    });
  }

  /* ── Pestañas ([data-tabs] con botones role="tab" y paneles role="tabpanel") ──
     Muestra un panel a la vez, soporta flechas/Inicio/Fin y abre el panel
     indicado en la URL (#id), así funcionan los enlaces desde otras páginas. */
  function initTabs(): void {
    document.querySelectorAll<HTMLElement>("[data-tabs]").forEach(function (root): void {
      const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
      if (tabs.length === 0) return;

      function panelOf(tab: HTMLButtonElement): HTMLElement | null {
        return document.getElementById(tab.getAttribute("aria-controls") || "");
      }

      // Indicador deslizante opcional (.prog-seg-thumb) que se mueve al tab elegido
      const thumb = root.querySelector<HTMLElement>(".prog-seg-thumb");
      function moveThumb(tab: HTMLButtonElement): void {
        if (!thumb) return;
        thumb.style.setProperty("--x", tab.offsetLeft + "px");
        thumb.style.setProperty("--w", tab.offsetWidth + "px");
        thumb.className = "prog-seg-thumb program--" + (tab.dataset.program || "");
        thumb.parentElement?.classList.add("is-ready");
      }
      window.addEventListener("resize", function (): void {
        const current = tabs.find(function (t): boolean { return t.getAttribute("aria-selected") === "true"; });
        if (current) moveThumb(current);
      });

      function select(tab: HTMLButtonElement, opts: { focus?: boolean; scroll?: boolean; updateHash?: boolean }): void {
        tabs.forEach(function (t): void {
          const on = t === tab;
          t.setAttribute("aria-selected", String(on));
          t.tabIndex = on ? 0 : -1;
          const panel = panelOf(t);
          if (!panel) return;
          panel.hidden = !on;
          panel.classList.toggle("is-active", on);
          if (on && !reduceMotion.matches) {
            panel.classList.remove("is-entering");
            void panel.offsetWidth;
            panel.classList.add("is-entering");
          }
        });
        moveThumb(tab);
        if (opts.focus) tab.focus();
        if (opts.updateHash) history.replaceState(null, "", "#" + (tab.getAttribute("aria-controls") || ""));
        if (opts.scroll) root.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      }

      tabs.forEach(function (tab, i): void {
        tab.addEventListener("click", function (): void { select(tab, { updateHash: true }); });
        tab.addEventListener("keydown", function (e: KeyboardEvent): void {
          let next = -1;
          if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
          else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") next = 0;
          else if (e.key === "End") next = tabs.length - 1;
          if (next >= 0) {
            e.preventDefault();
            select(tabs[next], { focus: true, updateHash: true });
          }
        });
      });

      function fromHash(scroll: boolean): void {
        const id = location.hash.slice(1);
        const tab = tabs.find(function (t): boolean { return t.getAttribute("aria-controls") === id; });
        if (tab) {
          select(tab, { scroll: scroll });
          return;
        }
        // El ancla puede apuntar a algo dentro de un panel (p. ej. #ds-mentores):
        // abre ese panel y baja hasta el elemento.
        const target = id ? document.getElementById(id) : null;
        const panel = target ? target.closest<HTMLElement>('[role="tabpanel"]') : null;
        const owner = panel ? tabs.find(function (t): boolean { return t.getAttribute("aria-controls") === panel.id; }) : undefined;
        if (owner && target) {
          select(owner, {});
          requestAnimationFrame(function (): void {
            target.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
          });
          return;
        }
        select(tabs.find(function (t): boolean { return t.getAttribute("aria-selected") === "true"; }) || tabs[0], {});
      }
      fromHash(true);
      window.addEventListener("hashchange", function (): void { fromHash(true); });
    });
  }

  /* ── Lista que se expande ([data-roster]): una fila abierta a la vez ── */
  function initRoster(): void {
    document.querySelectorAll<HTMLElement>("[data-roster]").forEach(function (list): void {
      list.addEventListener("click", function (e: MouseEvent): void {
        const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".roster-btn");
        if (!btn) return;
        const row = btn.parentElement;
        if (!row) return;
        const open = !row.classList.contains("is-open");
        list.querySelectorAll<HTMLElement>(".roster-row.is-open").forEach(function (r): void {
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
  function initProgramTracking(): void {
    document.querySelectorAll<HTMLElement>("[data-program-name]").forEach(function (el): void {
      el.addEventListener("click", function (): void {
        const mp = (window as unknown as { mixpanel?: { track?: (event: string, props: object) => void } }).mixpanel;
        if (mp && typeof mp.track === "function") mp.track("program_clicked", { name: el.dataset.programName });
      });
    });
  }

  /* ── Temporada navideña (temporal, 1 dic – 6 ene) ──
     El script del <head> pone html.navidad / html.anoviejo según la fecha (o ?navidad=1).
     Aquí se agregan las piezas decorativas: guirnalda, gorritos, nieve y el Año Viejo.
     Estilos en css/v2/navidad.css. */
  const SVG_NS = "http://www.w3.org/2000/svg";
  const GORRO =
    '<svg viewBox="0 0 40 32" aria-hidden="true"><path class="gorro-tela" d="M3 24 Q8 4 28 5 Q36 6 37 14 Q30 11 27 24 Z"/>' +
    '<path class="gorro-sombra" d="M27 24 Q30 11 37 14 Q33 13 30 24 Z"/><rect class="gorro-borde" x="1" y="20" width="30" height="8" rx="4"/>' +
    '<circle class="gorro-pompon" cx="36.5" cy="15" r="3.8"/></svg>';

  function trackNavidad(evento: string, props: object = {}): void {
    try {
      const mp = (window as unknown as { mixpanel?: { track?: (event: string, props: object) => void } }).mixpanel;
      if (mp && typeof mp.track === "function") mp.track(evento, props);
    } catch {
      // Un tracker bloqueado no debe romper nada.
    }
  }

  function initGuirnalda(): void {
    const header = document.getElementById("site-header");
    if (!header) return;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "guirnalda");
    svg.setAttribute("aria-hidden", "true");
    header.appendChild(svg);

    function dibujar(): void {
      const ancho = header!.clientWidth;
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
    window.addEventListener("resize", function (): void {
      window.clearTimeout(espera);
      espera = window.setTimeout(dibujar, 150);
    });
  }

  function initGorros(): void {
    const marcas: Array<[string, string]> = [[".site-header .brand", "gorro--logo"], [".wa-float", "gorro--wa"]];
    marcas.forEach(function ([selector, clase]): void {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return;
      const gorro = document.createElement("span");
      gorro.className = "gorro " + clase;
      gorro.innerHTML = GORRO;
      el.appendChild(gorro);
    });
  }

  function initNieve(): void {
    const panel = document.querySelector<HTMLElement>(".hero-panel");
    if (!panel) return;
    const canvas = document.createElement("canvas");
    canvas.className = "nieve";
    canvas.setAttribute("aria-hidden", "true");
    panel.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--white").trim() || "white";

    type Copo = { x: number; y: number; r: number; v: number; fase: number };
    let copos: Copo[] = [];
    let ancho = 0;
    let alto = 0;

    function medir(): void {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = panel!.clientWidth;
      alto = panel!.clientHeight;
      canvas.width = ancho * dpr;
      canvas.height = alto * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!copos.length) {
        copos = Array.from({ length: 60 }, function (): Copo {
          return { x: Math.random() * ancho, y: Math.random() * alto, r: 1.6 + Math.random() * 3, v: 0.25 + Math.random() * 0.6, fase: Math.random() * 6.28 };
        });
      }
    }

    function pintar(): void {
      ctx!.clearRect(0, 0, ancho, alto);
      ctx!.fillStyle = color;
      copos.forEach(function (c): void {
        ctx!.globalAlpha = 0.55 + c.r / 8;
        ctx!.beginPath();
        ctx!.arc(c.x, c.y, c.r, 0, 6.283);
        ctx!.fill();
      });
    }

    let activo = false;
    function cuadro(): void {
      if (!activo) return;
      copos.forEach(function (c): void {
        c.fase += 0.012;
        c.y += c.v;
        c.x += Math.sin(c.fase) * 0.35;
        if (c.y > alto + 4) { c.y = -4; c.x = Math.random() * ancho; }
      });
      pintar();
      requestAnimationFrame(cuadro);
    }

    medir();
    pintar();
    window.addEventListener("resize", function (): void { medir(); pintar(); });
    if (reduceMotion.matches || !("IntersectionObserver" in window)) return;
    const visor = new IntersectionObserver(function (entradas): void {
      const visible = entradas[0].isIntersecting;
      if (visible && !activo) { activo = true; requestAnimationFrame(cuadro); }
      if (!visible) activo = false;
    });
    visor.observe(panel);
  }

  function initAnoViejo(): void {
    const sec = document.querySelector<HTMLElement>("[data-anoviejo]");
    const form = sec?.querySelector<HTMLFormElement>("[data-anoviejo-form]");
    const input = sec?.querySelector<HTMLInputElement>("#anoviejo-excusa");
    const fin = sec?.querySelector<HTMLElement>("[data-anoviejo-fin]");
    const msg = sec?.querySelector<HTMLElement>("[data-anoviejo-msg]");
    const l1 = sec?.querySelector<SVGTSpanElement>("[data-av-l1]");
    const l2 = sec?.querySelector<SVGTSpanElement>("[data-av-l2]");
    if (!sec || !form || !input || !fin || !msg || !l1 || !l2) return;
    if (!document.documentElement.classList.contains("anoviejo")) return;

    // Parte la excusa en dos líneas para el cartel del monigote.
    function escribirCartel(texto: string): void {
      const palabras = texto.split(/\s+/);
      let a = "";
      while (palabras.length && (a + " " + palabras[0]).trim().length <= 14) a = (a + " " + palabras.shift()).trim();
      let b = palabras.join(" ");
      if (b.length > 15) b = b.slice(0, 14) + "…";
      l1!.textContent = a || texto.slice(0, 14);
      l2!.textContent = b;
    }

    sec.querySelectorAll<HTMLButtonElement>("[data-excusa]").forEach(function (chip): void {
      chip.addEventListener("click", function (): void {
        input!.value = chip.dataset.excusa || "";
        escribirCartel(input!.value);
        input!.focus();
      });
    });
    input.addEventListener("input", function (): void { escribirCartel(input!.value.trim() || "No tengo tiempo"); });

    form.addEventListener("submit", function (e): void {
      e.preventDefault();
      const excusa = input!.value.trim() || "No tengo tiempo";
      escribirCartel(excusa);
      sec!.classList.add("is-burning");
      form!.hidden = true;
      trackNavidad("Navidad: año viejo quemado");
      window.setTimeout(function (): void {
        msg!.textContent = "Chao, “" + excusa + "”. El 2027 empieza sin excusas.";
        fin!.hidden = false;
      }, reduceMotion.matches ? 0 : 2600);
    });

    sec.querySelector<HTMLButtonElement>("[data-anoviejo-otra]")?.addEventListener("click", function (): void {
      sec!.classList.remove("is-burning");
      fin!.hidden = true;
      form!.hidden = false;
      input!.value = "";
      escribirCartel("No tengo tiempo");
      input!.focus();
    });
  }

  function initNavidad(): void {
    if (!document.documentElement.classList.contains("navidad")) return;
    initGuirnalda();
    initGorros();
    initNieve();
    initAnoViejo();
  }

  initNav();
  initHeader();
  initReveal();
  initTilt();
  initCarousel();
  initMarqueeControls();
  initFaqSearch();
  initScrollspy();
  initTabs();
  initRoster();
  initProgramTracking();
  initNavidad();
})();
