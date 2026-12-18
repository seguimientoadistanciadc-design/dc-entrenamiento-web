(function () {
  "use strict";

  function safe(fn, name) {
    try { fn(); } catch (e) { console.warn("[" + name + "]", e); }
  }

  /* ─── ENTREVISTA: PLAN PRESELECCIONADO (?plan=) ─── */
  function initEntrevistaPlanParam() {
    const PLAN_MAP = {
      "plan-4": "Plan de entrenamiento — 4 semanas",
      "plan-12": "Plan de entrenamiento — 12 semanas",
      "mentoria": "Mentoría profesional"
    };
    const form = document.getElementById("entrevista-form");
    const banner = document.getElementById("mform-plan-banner");
    const bannerName = document.getElementById("mform-plan-banner-name");
    if (!form || !banner || !bannerName) return;

    const slug = new URLSearchParams(location.search).get("plan");
    const label = PLAN_MAP[slug];
    if (!label) return;

    const radio = form.querySelector('input[name="servicio"][value="' + slug + '"]');
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
    }
    bannerName.textContent = label;
    banner.hidden = false;
  }

  /* ─── ENTREVISTA: ACORDEÓN DE SECCIONES ─── */
  function initEntrevistaAccordion() {
    document.querySelectorAll(".mform-section").forEach(section => {
      const head = section.querySelector(".mform-section-head");
      const body = section.querySelector(".mform-section-body");
      if (!head || !body) return;
      if (head.getAttribute("aria-expanded") === "false") body.hidden = true;
      head.addEventListener("click", () => {
        const expanded = head.getAttribute("aria-expanded") === "true";
        head.setAttribute("aria-expanded", String(!expanded));
        body.hidden = expanded;
      });
    });
  }

  /* ─── ENTREVISTA: STEPPERS NUMÉRICOS ─── */
  function initEntrevistaSteppers() {
    document.querySelectorAll(".mform-stepper-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const input = btn.parentElement.querySelector(".mform-stepper-input");
        if (!input) return;
        btn.dataset.step === "up" ? input.stepUp() : input.stepDown();
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  /* ─── ENTREVISTA: SELECTOR DE DÍAS Y TIEMPO ─── */
  function initEntrevistaDays() {
    const wrap = document.getElementById("mform-days");
    const totalEl = document.getElementById("mform-days-total-val");
    if (!wrap || !totalEl) return;

    function syncDay(day) {
      if (!day) return;
      const check = day.querySelector(".mform-day-check");
      const time = day.querySelector(".mform-day-time");
      if (!check || !time) return;
      time.disabled = !check.checked;
    }
    function updateTotal() {
      let totalMin = 0;
      wrap.querySelectorAll(".mform-day").forEach(day => {
        const check = day.querySelector(".mform-day-check");
        const time = day.querySelector(".mform-day-time");
        if (check && check.checked && time) totalMin += Number(time.value) || 0;
      });
      totalEl.textContent = Math.floor(totalMin / 60) + "h " + (totalMin % 60) + "m";
    }

    wrap.querySelectorAll(".mform-day").forEach(syncDay);
    updateTotal();

    wrap.addEventListener("change", e => {
      if (e.target.classList.contains("mform-day-check")) syncDay(e.target.closest(".mform-day"));
      updateTotal();
    });
    wrap.addEventListener("input", e => {
      if (e.target.classList.contains("mform-day-time")) updateTotal();
    });
  }

  /* ─── ENTREVISTA: ESCALAS Y SLIDER ─── */
  function initEntrevistaScales() {
    document.querySelectorAll(".mform-scale[data-labels]").forEach(scale => {
      const labels = scale.getAttribute("data-labels").split(",");
      const caption = scale.nextElementSibling && scale.nextElementSibling.classList.contains("mform-scale-caption")
        ? scale.nextElementSibling : null;
      function sync() {
        const checked = scale.querySelector("input:checked");
        if (caption) caption.textContent = checked ? (labels[Number(checked.value) - 1] || "") : "";
      }
      scale.addEventListener("change", sync);
      sync();
    });

    const sleepInput = document.getElementById("e-sueno");
    const sleepCaption = document.getElementById("e-sueno-caption");
    if (sleepInput && sleepCaption) {
      const sleepLabels = ["Muy mala", "Muy mala", "Muy mala", "Mala", "Mala", "Regular", "Regular", "Buena", "Buena", "Excelente", "Excelente"];
      function syncSleep() { sleepCaption.textContent = sleepLabels[Number(sleepInput.value)] || ""; }
      sleepInput.addEventListener("input", syncSleep);
      syncSleep();
    }
  }

  /* ─── ENTREVISTA: BARRA DE PROGRESO ─── */
  function initEntrevistaProgress() {
    const form = document.getElementById("entrevista-form");
    const fill = document.getElementById("mform-progress-fill");
    const pct = document.getElementById("mform-progress-pct");
    if (!form || !fill || !pct) return;

    function isFilled(field) {
      const radios = field.querySelectorAll('input[type="radio"]');
      if (radios.length) return Array.from(radios).some(r => r.checked);
      const checkboxes = field.querySelectorAll('input[type="checkbox"]');
      if (checkboxes.length) return Array.from(checkboxes).some(c => c.checked);
      if (field.querySelector('input[type="range"], input[type="number"]')) return true;
      const select = field.querySelector("select");
      if (select) return select.value !== "";
      const textish = field.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], textarea');
      if (textish.length) return Array.from(textish).some(t => t.value.trim() !== "");
      return false;
    }

    function update() {
      const fields = form.querySelectorAll("[data-progress]");
      if (!fields.length) return;
      let filled = 0;
      fields.forEach(f => { if (isFilled(f)) filled++; });
      const percent = Math.round((filled / fields.length) * 100);
      fill.style.width = percent + "%";
      pct.textContent = percent + "%";
    }

    form.addEventListener("input", update);
    form.addEventListener("change", update);
    update();
  }

  /* ─── ENTREVISTA: ENVÍO AL BACKEND REAL (/contact) ─── */
  function buildEntrevistaMensaje(form) {
    const skip = new Set(["Nombre completo", "Correo electrónico", "Teléfono", "servicio", "_honey"]);
    const lines = [];
    const grouped = {};
    const groupOrder = [];
    form.querySelectorAll("input[name], select[name], textarea[name]").forEach(el => {
      const name = el.name;
      if (skip.has(name)) return;
      if (el.type === "radio") {
        if (!el.checked) return;
        lines.push(name + ": " + el.value);
        return;
      }
      if (el.type === "checkbox") {
        if (!el.checked) return;
        if (!grouped[name]) { grouped[name] = []; groupOrder.push(name); }
        grouped[name].push(el.value);
        return;
      }
      if (el.disabled) return;
      const val = (el.value || "").toString().trim();
      if (!val) return;
      lines.push(name + ": " + val);
    });
    groupOrder.forEach(name => lines.push(name + ": " + grouped[name].join(", ")));
    const phone = form.querySelector('[name="Teléfono"]');
    const header = phone && phone.value.trim() ? "Teléfono: " + phone.value.trim() : "";
    let mensaje = (header ? header + "\n" : "") + lines.join("\n");
    if (mensaje.length > 3900) mensaje = mensaje.slice(0, 3900) + "…";
    return mensaje;
  }

  /* ─── ENTREVISTA CONECTADA CON LA APP (Supabase) ─── */
  // Clave publicable: es pública por diseño (la misma que usa la app); los
  // permisos los controla la base de datos.
  const DC_APP = {
    url: "https://yeuthucawhhwelwelftq.supabase.co",
    key: "sb_publishable_ryKIhEmUL9_C4zqvknQnYw_EWYo0qF9"
  };
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function entrevistaToken() {
    const t = new URLSearchParams(location.search).get("c");
    return t && UUID_RE.test(t) ? t : null;
  }

  async function dcAppRpc(fn, args) {
    const res = await fetch(DC_APP.url + "/rest/v1/rpc/" + fn, {
      method: "POST",
      headers: { apikey: DC_APP.key, "Content-Type": "application/json" },
      body: JSON.stringify(args)
    });
    if (!res.ok) throw new Error("rpc " + fn + " " + res.status);
    return res.json();
  }

  /** Respuestas en el orden del formulario: [{ q, a }] (las de varias opciones, como lista). */
  function collectEntrevistaAnswers(form) {
    const skip = new Set(["Nombre completo", "Correo electrónico", "Teléfono", "servicio", "_honey"]);
    const out = [];
    const byName = {};
    form.querySelectorAll("input[name], select[name], textarea[name]").forEach(el => {
      const name = el.name;
      if (skip.has(name) || el.disabled) return;
      const cond = el.closest(".mform-cond");
      if (cond && getComputedStyle(cond).display === "none") return; // pregunta que no aplica
      if (el.type === "checkbox") {
        if (!el.checked) return;
        if (!byName[name]) { byName[name] = { q: name, a: [] }; out.push(byName[name]); }
        byName[name].a.push(el.value);
        return;
      }
      if (el.type === "radio" && !el.checked) return;
      const val = (el.value || "").toString().trim();
      if (!val) return;
      out.push({ q: name, a: val.slice(0, 4000) });
    });
    return out;
  }

  /** Enlace personal (?c=…): precarga nombre, correo y teléfono del cliente. */
  function initEntrevistaClientLink() {
    const form = document.getElementById("entrevista-form");
    const banner = document.getElementById("mform-client-banner");
    const token = entrevistaToken();
    if (!form || !banner || !token) return;
    dcAppRpc("intake_info", { p_token: token }).then(info => {
      if (!info) return;
      const set = (name, v) => {
        const el = form.querySelector('[name="' + name + '"]');
        if (el && v && !el.value) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }
      };
      set("Nombre completo", info.full_name);
      set("Correo electrónico", info.email);
      set("Teléfono", info.phone);
      const first = String(info.full_name || "").split(" ")[0];
      document.getElementById("mform-client-banner-title").textContent =
        info.answered ? first + ", ya recibí tu entrevista" : "Hola " + first + ", esta es tu entrevista inicial";
      document.getElementById("mform-client-banner-text").textContent = info.answered
        ? "Si quieres corregir algo, puedes enviarla de nuevo: guardaré la versión más reciente."
        : "Tus respuestas llegan directo a tu ficha en la app de DC Entrenamiento. Con ellas diseño tu programa.";
      banner.hidden = false;
    }).catch(() => { /* sin conexión con la app: el formulario funciona igual */ });
  }

  function initEntrevistaForm() {
    const form = document.getElementById("entrevista-form");
    const btn = document.getElementById("entrevista-submit");
    if (!form || !btn) return;

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const honey = form.querySelector('[name="_honey"]');
      if (honey && honey.value) return;

      const servicioEl = form.querySelector('input[name="servicio"]:checked');
      const expEl = form.querySelector('input[name="Experiencia entrenando"]:checked');

      const payload = {
        nombre: (form.querySelector('[name="Nombre completo"]').value || "").trim(),
        email: (form.querySelector('[name="Correo electrónico"]').value || "").trim(),
        servicio: servicioEl ? servicioEl.value : "consulta",
        experiencia: expEl ? expEl.getAttribute("data-exp-bucket") : null,
        mensaje: buildEntrevistaMensaje(form)
      };

      btn.classList.remove("is-success");
      btn.classList.add("is-loading");
      btn.disabled = true;

      const base = (window.DCAuth && window.DCAuth.apiBase) || "";
      // 1) A la app (ficha del cliente o prospecto) · 2) al correo de siempre
      const toApp = dcAppRpc("submit_intake", {
        p_token: entrevistaToken(),
        p_full_name: payload.nombre,
        p_email: payload.email,
        p_phone: (form.querySelector('[name="Teléfono"]').value || "").trim(),
        p_service: payload.servicio,
        p_answers: collectEntrevistaAnswers(form)
      }).then(() => true, () => false);
      const toMail = fetch(base + "/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(res => res.ok, () => false);
      const [okApp, okMail] = await Promise.all([toApp, toMail]);
      const ok = okApp || okMail;

      btn.classList.remove("is-loading");

      if (ok) {
        btn.classList.add("is-success");
        setTimeout(() => {
          btn.classList.remove("is-success");
          btn.disabled = false;
          form.reset();
          document.querySelectorAll(".mform-scale-caption").forEach(c => { c.textContent = ""; });
          const sleepCaption = document.getElementById("e-sueno-caption");
          if (sleepCaption) sleepCaption.textContent = "Buena";
          const totalEl = document.getElementById("mform-days-total-val");
          if (totalEl) totalEl.textContent = "4h 20m";
        }, 4000);
      } else {
        btn.disabled = false;
        if (window.DCAuth && window.DCAuth.toast) {
          window.DCAuth.toast("No se pudo enviar tu entrevista. Escríbenos a contacto@dcentrenamiento.com o inténtalo más tarde.");
        }
      }
    });
  }

  /* ─── NAV ─── */
  function initNav() {
    const nav = document.getElementById("nav");
    if (!nav) return;
    const burger = nav.querySelector(".nav-burger");
    const mobileMenu = document.getElementById("nav-mobile");
    const overlay = document.querySelector(".nav-overlay");
    const mobileLinks = mobileMenu ? mobileMenu.querySelectorAll(".nav-mobile-link") : [];
    const closeBtn = mobileMenu ? mobileMenu.querySelector(".nav-mobile-close") : null;

    // Solidify nav on scroll
    const sentinel = document.createElement("div");
    sentinel.style.cssText = "position:absolute;top:80px;left:0;width:1px;height:1px;pointer-events:none;";
    document.body.prepend(sentinel);
    const io = new IntersectionObserver(([e]) => nav.classList.toggle("is-scrolled", !e.isIntersecting), { threshold: 0 });
    io.observe(sentinel);

    function openMenu() {
      if (!mobileMenu) return;
      burger.classList.add("is-open");
      burger.setAttribute("aria-expanded", "true");
      mobileMenu.classList.add("is-open");
      mobileMenu.setAttribute("aria-hidden", "false");
      if (overlay) overlay.classList.add("is-open");
      document.body.style.overflow = "hidden";
    }
    function closeMenu() {
      if (!mobileMenu) return;
      burger.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
      mobileMenu.classList.remove("is-open");
      mobileMenu.setAttribute("aria-hidden", "true");
      if (overlay) overlay.classList.remove("is-open");
      document.body.style.overflow = "";
    }
    if (burger) burger.addEventListener("click", () => mobileMenu.classList.contains("is-open") ? closeMenu() : openMenu());
    if (closeBtn) closeBtn.addEventListener("click", closeMenu);
    if (overlay) overlay.addEventListener("click", closeMenu);
    mobileLinks.forEach(l => l.addEventListener("click", closeMenu));
  }

  /* ─── SMOOTH SCROLL ─── */
  function initSmoothScroll() {
    document.addEventListener("click", e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href");
      if (!id || id === "#") return;
      const el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 80, behavior: reduced ? "auto" : "smooth" });
    });
  }

  /* ─── HERO ENTRANCE ─── */
  function initHeroEntrance() {
    const lines = document.querySelectorAll(".hero-title-line");
    const sub = document.querySelector(".hero-sub");
    const actions = document.querySelector(".hero-actions");
    if (!lines.length) return;

    if (window.gsap) {
      gsap.to(lines, { opacity: 1, y: 0, duration: 1.1, stagger: 0.18, ease: "expo.out", delay: 0.25 });
      gsap.to(sub, { opacity: 1, y: 0, duration: 1, ease: "expo.out", delay: 0.75 });
      gsap.to(actions, { opacity: 1, y: 0, duration: 1, ease: "expo.out", delay: 0.92 });
    } else {
      lines.forEach(l => { l.style.opacity = 1; l.style.transform = "none"; });
      if (sub) { sub.style.opacity = 1; sub.style.transform = "none"; }
      if (actions) { actions.style.opacity = 1; actions.style.transform = "none"; }
    }
  }

  /* ─── MOUSE-REACTIVE GRADIENT ─── */
  function initMouseGradient() {
    const grad = document.querySelector("[data-mouse-gradient]");
    if (!grad) return;
    let tx = 15, ty = 65, cx = 15, cy = 65;

    function lerp(a, b, t) { return a + (b - a) * t; }
    function tick() {
      cx = lerp(cx, tx, 0.055);
      cy = lerp(cy, ty, 0.055);
      document.documentElement.style.setProperty("--mx", cx + "%");
      document.documentElement.style.setProperty("--my", cy + "%");
      requestAnimationFrame(tick);
    }
    window.addEventListener("mousemove", e => {
      tx = (e.clientX / window.innerWidth) * 100;
      ty = (e.clientY / window.innerHeight) * 100;
    });
    requestAnimationFrame(tick);
  }

  /* ─── SCROLL REVEALS ─── */
  function initReveals() {
    const items = document.querySelectorAll(".reveal[data-reveal]");
    if (!items.length) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.04, rootMargin: "0px 0px -3% 0px" });

    items.forEach((el, i) => {
      el.style.transitionDelay = (i % 4) * 0.08 + "s";
      io.observe(el);
    });
    // Safety net
    setTimeout(() => {
      document.querySelectorAll(".reveal[data-reveal]:not(.is-visible)").forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-visible");
      });
    }, 6000);
  }

  /* ─── COUNT-UP ─── */
  function initCountUp() {
    const items = document.querySelectorAll("[data-count-to]");
    if (!items.length) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const el = e.target;
        const target = parseInt(el.dataset.countTo, 10);
        const suffix = el.dataset.suffix || "";
        const duration = 1800;
        const start = performance.now();
        function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
        function update(now) {
          const p = Math.min((now - start) / duration, 1);
          el.textContent = Math.round(easeOut(p) * target).toLocaleString("es-MX") + suffix;
          if (p < 1) requestAnimationFrame(update);
        }
        requestAnimationFrame(update);
      });
    }, { threshold: 0.5 });
    items.forEach(el => io.observe(el));
  }

  /* ─── INSTAGRAM FOLLOWERS (display static) ─── */
  function initInstagramStat() {
    const el = document.querySelector(".instagram-followers");
    if (!el) return;
    // Número real de seguidores en Instagram.
    el.textContent = "7,500";
    el.dataset.countTo = "7500";
    el.dataset.suffix = "";
  }

  /* ─── GSAP SCROLL ANIMATIONS ─── */
  function initScrollAnimations() {
    // Nota: estas tarjetas (.service-card, .blog-card) YA aparecen con el sistema
    // `.reveal` (IntersectionObserver en initReveals), que funciona con cualquier
    // tipo de scroll. Antes había aquí animaciones GSAP con ScrollTrigger que, al
    // no estar integradas con el scroll suave (Lenis), NO se disparaban al hacer
    // scroll y dejaban las tarjetas en opacity:0 en línea (invisibles, con hueco).
    // Se eliminaron para evitar ese conflicto. (`.resource-card`/`.resources-grid`
    // ya no existen en el HTML.)
    return;
  }

  /* ─── CARD TILT ─── */
  function initCardTilt() {
    if (matchMedia("(hover: none)").matches) return;
    const cards = document.querySelectorAll(".service-card, .resource-card, .blog-card");
    cards.forEach(card => {
      card.addEventListener("mousemove", e => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `translateY(-5px) rotateX(${-y * 4}deg) rotateY(${x * 4}deg)`;
        card.style.transition = "transform 0.1s";
      });
      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
        card.style.transition = "transform 0.45s cubic-bezier(0.16,1,0.3,1)";
      });
    });
  }

  /* ─── CONTACT FORM ─── */
  function initContactForm() {
    const form = document.getElementById("contact-form");
    const btn = document.getElementById("form-submit");
    if (!form || !btn) return;

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;

      const payload = {
        nombre: (form.querySelector('[name="nombre"]').value || "").trim(),
        email: (form.querySelector('[name="email"]').value || "").trim(),
        servicio: form.querySelector('[name="servicio"]').value || "",
        experiencia: form.querySelector('[name="experiencia"]').value || null,
        mensaje: (form.querySelector('[name="mensaje"]').value || "").trim()
      };

      btn.classList.add("is-loading");
      btn.disabled = true;

      const base = (window.DCAuth && window.DCAuth.apiBase) || "";
      let ok = false;
      try {
        const res = await fetch(base + "/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        ok = res.ok;
      } catch (err) {
        ok = false;
      }

      btn.classList.remove("is-loading");

      if (ok) {
        btn.classList.add("is-success");
        setTimeout(() => {
          btn.classList.remove("is-success");
          btn.disabled = false;
          form.reset();
        }, 4000);
      } else {
        btn.disabled = false;
        if (window.DCAuth && window.DCAuth.toast) {
          window.DCAuth.toast("No se pudo enviar tu solicitud. Escríbenos a contacto@dcentrenamiento.com o inténtalo más tarde.");
        }
      }
    });
  }

  /* ─── ETAPA A: guía de scroll, barra de progreso, aviso "Desliza" y brillo del cursor ─── */
  const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initScrollRail() {
    const sections = Array.prototype.slice.call(document.querySelectorAll("section[data-rail][id]"));
    if (sections.length < 3) return;
    const rail = document.createElement("nav");
    rail.className = "scroll-rail";
    rail.setAttribute("aria-label", "Secciones de la página");
    const links = sections.map(sec => {
      const a = document.createElement("a");
      a.href = "#" + sec.id;
      a.innerHTML = "<span></span><i></i>";
      a.querySelector("span").textContent = sec.getAttribute("data-rail");
      a.setAttribute("aria-label", sec.getAttribute("data-rail"));
      rail.appendChild(a);
      return a;
    });
    document.body.appendChild(rail);
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const i = sections.indexOf(e.target);
        links.forEach((a, j) => {
          a.classList.toggle("is-active", j === i);
          if (j === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(sec => io.observe(sec));
  }

  function initScrollProgress() {
    const bar = document.createElement("div");
    bar.className = "scroll-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    const hints = document.querySelectorAll(".scroll-hint");
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const y = window.scrollY;
      bar.style.setProperty("--scroll", max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
      hints.forEach(h => h.style.setProperty("--hint", Math.max(0, 1 - y / 220).toFixed(3)));
      ticking = false;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  function initCursorGlow() {
    if (prefersReducedMotion() || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);
    let tx = innerWidth / 2, ty = innerHeight / 2, cx = tx, cy = ty, running = false;
    const tick = () => {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      glow.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      if (Math.abs(tx - cx) > 0.5 || Math.abs(ty - cy) > 0.5) requestAnimationFrame(tick);
      else running = false;
    };
    window.addEventListener("pointermove", e => {
      tx = e.clientX; ty = e.clientY;
      glow.classList.add("is-on");
      if (!running) { running = true; requestAnimationFrame(tick); }
    }, { passive: true });
    document.addEventListener("pointerleave", () => glow.classList.remove("is-on"));
  }

  /* ─── ETAPA B: línea de tiempo de "Cómo trabajamos" ───
     La línea se llena mientras la franja cruza la pantalla y cada paso se
     enciende al alcanzarlo. Con movimiento reducido aparece completa. */
  function initTimeline() {
    const list = document.querySelector(".proceso-list");
    if (!list) return;
    const items = Array.prototype.slice.call(list.querySelectorAll(".proceso-item"));
    const paint = p => {
      list.style.setProperty("--fill", p.toFixed(3));
      items.forEach((it, i) => it.classList.toggle("is-reached", p >= (items.length > 1 ? i / (items.length - 1) : 0) - 0.001));
    };
    if (prefersReducedMotion()) { paint(1); return; }
    let ticking = false;
    const update = () => {
      const r = list.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.45)));
      paint(p);
      ticking = false;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ─── PESTAÑAS (página de la app) ───
     Sin JavaScript se ven todos los paneles; con JavaScript solo el activo.
     Flechas izquierda/derecha, Inicio y Fin mueven entre pestañas. */
  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach(root => {
      const tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
      if (!tabs.length) return;
      const select = (tab, focus) => {
        tabs.forEach(t => {
          const on = t === tab;
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.tabIndex = on ? 0 : -1;
          const panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab, false));
        tab.addEventListener("keydown", e => {
          const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          select(tabs[(next + tabs.length) % tabs.length], true);
        });
      });
      select(tabs.find(t => t.getAttribute("aria-selected") === "true") || tabs[0], false);
      root.classList.add("is-ready");
    });
  }

  /* ─── BOTÓN FIJO "SOLICITAR ASESORÍA" (celular) ───
     Aparece al pasar el hero y se oculta mientras se ven los planes o el
     formulario de contacto, para no tapar lo que el visitante está leyendo. */
  function initStickyCta() {
    const btn = document.querySelector("[data-sticky-cta]");
    if (!btn || !("IntersectionObserver" in window)) return;
    const watched = ["inicio", "asesoria", "contacto", "cierre"]
      .map(id => document.getElementById(id))
      .filter(Boolean);
    const visible = new Set();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id));
      const show = visible.size === 0;
      btn.classList.toggle("is-visible", show);
      btn.setAttribute("aria-hidden", show ? "false" : "true");
      btn.tabIndex = show ? 0 : -1;
    }, { threshold: 0.12 });
    watched.forEach(el => io.observe(el));
  }

  /* ─── CREDITS ─── */
  function initCredits() {
    const el = document.getElementById("photo-credits");
    if (!el) return;
    fetch("assets/credits.json")
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || !Array.isArray(data) || !data.length) return;
        const items = data.filter(c => c && c.creator);
        if (!items.length) return;
        el.innerHTML = "<small>Imágenes de stock: " +
          items.slice(0, 3).map(c =>
            `<a href="${c.foreign_landing_url || '#'}" target="_blank" rel="noopener">${c.title || 'Foto'} (${c.creator})</a>`
          ).join(", ") + " vía Openverse (CC)</small>";
      })
      .catch(() => {});
  }

  /* ─── COVERFLOW 3D (Volumen 1) ─── */
  function initCoverflow() {
    const cf = document.getElementById("coverflow");
    if (!cf) return;
    const stage = cf.querySelector("[data-coverflow-stage]");
    const items = Array.prototype.slice.call(cf.querySelectorAll(".cf-item"));
    const dotsWrap = cf.querySelector("[data-coverflow-dots]");
    const captionEl = cf.querySelector("[data-coverflow-caption]");
    const prev = cf.querySelector(".coverflow-prev");
    const next = cf.querySelector(".coverflow-next");
    if (!items.length) return;
    const n = items.length;
    let active = 0;
    let timer = null;

    const dots = items.map((_, i) => {
      const d = document.createElement("button");
      d.className = "cf-dot";
      d.type = "button";
      d.setAttribute("aria-label", "Ir a la portada " + (i + 1));
      d.addEventListener("click", () => { go(i); restartAuto(); });
      dotsWrap.appendChild(d);
      return d;
    });

    function render() {
      items.forEach((item, i) => {
        const offset = i - active;
        const abs = Math.abs(offset);
        const sign = offset < 0 ? -1 : 1;
        const x = offset * 165;
        const rotate = offset === 0 ? 0 : -sign * 38;
        const scale = offset === 0 ? 1 : Math.max(0.72, 0.82 - (abs - 1) * 0.08);
        const z = offset === 0 ? 0 : -120 - (abs - 1) * 60;
        const opacity = abs > 2 ? 0 : (offset === 0 ? 1 : 0.55 - (abs - 1) * 0.18);
        item.style.transform = `translateX(${x}px) translateZ(${z}px) rotateY(${rotate}deg) scale(${scale})`;
        item.style.opacity = opacity;
        item.style.zIndex = String(100 - abs);
        item.style.pointerEvents = abs > 2 ? "none" : "auto";
        item.classList.toggle("is-active", offset === 0);
      });
      dots.forEach((d, i) => d.classList.toggle("is-active", i === active));
      // Caption externo (fuera del área recortada) con la portada activa.
      if (captionEl) {
        const fig = items[active].querySelector("figcaption");
        const num = fig ? fig.querySelector(".cf-num") : null;
        const name = fig ? fig.querySelector(".cf-name") : null;
        captionEl.innerHTML =
          '<span class="cf-num">' + (num ? num.textContent : "") + "</span>" +
          '<span class="cf-name">' + (name ? name.textContent : "") + "</span>";
      }
    }

    function go(i) { active = (i + n) % n; render(); }
    const nextFn = () => go(active + 1);
    const prevFn = () => go(active - 1);

    if (next) next.addEventListener("click", () => { nextFn(); restartAuto(); });
    if (prev) prev.addEventListener("click", () => { prevFn(); restartAuto(); });
    items.forEach((item, i) => item.addEventListener("click", () => { if (i !== active) { go(i); restartAuto(); } }));

    cf.setAttribute("tabindex", "0");
    cf.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { prevFn(); restartAuto(); }
      else if (e.key === "ArrowRight") { nextFn(); restartAuto(); }
    });

    // Swipe táctil
    let startX = null;
    stage.addEventListener("touchstart", e => { startX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) { dx < 0 ? nextFn() : prevFn(); restartAuto(); }
      startX = null;
    });

    // Autoplay con pausa al pasar el cursor
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function startAuto() { if (!reduced) { stopAuto(); timer = setInterval(nextFn, 4500); } }
    function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }
    function restartAuto() { stopAuto(); startAuto(); }
    cf.addEventListener("mouseenter", stopAuto);
    cf.addEventListener("mouseleave", startAuto);

    render();
    startAuto();
  }

  /* ─── PRESENTACIÓN GRATIS — captura de correo ─── */
  function initLeadForm() {
    const form = document.getElementById("lead-form");
    if (!form) return;
    const msg = form.parentElement.querySelector("[data-lead-msg]");
    const btn = form.querySelector(".vol-lead-submit");
    const file = form.getAttribute("data-lead-file") || "presentacion-volumen-1.pdf";

    function showMsg(text, ok) {
      if (!msg) return;
      msg.textContent = text;
      msg.hidden = false;
      msg.classList.toggle("is-ok", !!ok);
      msg.classList.toggle("is-err", !ok);
    }
    function downloadFile() {
      const a = document.createElement("a");
      a.href = encodeURI(file);
      a.setAttribute("download", file);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    form.addEventListener("submit", async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const email = form.querySelector('[name="email"]').value.trim();
      btn.classList.add("is-loading");
      try {
        // Intenta guardar el correo en el backend (no bloquea la descarga si falla).
        const base = (window.DCAuth && window.DCAuth.apiBase) || "";
        if (base) {
          try {
            await fetch(base + "/leads", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: email, source: "presentacion-volumen-1" })
            });
          } catch (err) { /* sin conexión con el backend: continúa */ }
        }
        showMsg("¡Listo! Tu descarga comienza ahora. ¡Gracias por tu interés!", true);
        downloadFile();
        form.reset();
      } finally {
        btn.classList.remove("is-loading");
      }
    });
  }

  /* ─── BOTÓN COMPRAR VOLUMEN 1 → Mercado Pago ─── */
  function initVolBuy() {
    const btn = document.querySelector("[data-vol-buy]");
    if (!btn || !window.DCAuth) return;
    const slug = btn.getAttribute("data-vol-buy") || "volumen-1";

    btn.addEventListener("click", async () => {
      // Requiere sesión: si no hay, abrir registro.
      if (!window.DCAuth.isAuthenticated()) {
        window.DCAuth.toast && window.DCAuth.toast("Crea tu cuenta para continuar con la compra.");
        window.DCAuth.openModal("register");
        return;
      }

      const original = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Redirigiendo a Mercado Pago…";
      try {
        const res = await window.DCAuth.fetchAuthed("/checkout/" + slug, { method: "POST" });
        if (res.status === 401) {
          window.DCAuth.toast && window.DCAuth.toast("Tu sesión expiró. Inicia sesión de nuevo.");
          window.DCAuth.openModal("login");
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.init_point) {
          window.DCAuth.toast && window.DCAuth.toast("No se pudo iniciar el pago. Inténtalo más tarde.");
          return;
        }
        // Redirige a la pasarela de Mercado Pago.
        window.location.href = data.init_point;
      } catch (err) {
        window.DCAuth.toast && window.DCAuth.toast("No se pudo conectar con el servidor.");
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    });
  }

  /* ─── REGRESO DEL PAGO (?pago=exito|pendiente|error) ─── */
  function initPagoReturn() {
    const params = new URLSearchParams(window.location.search);
    const pago = params.get("pago");
    if (!pago) return;
    const messages = {
      exito: "¡Pago aprobado! Gracias por tu compra. En breve tendrás acceso a tu Volumen 1.",
      pendiente: "Tu pago quedó pendiente de confirmación. Te avisaremos cuando se acredite.",
      error: "El pago no se completó. Puedes intentarlo de nuevo cuando quieras."
    };
    const msg = messages[pago];
    if (msg && window.DCAuth && window.DCAuth.toast) window.DCAuth.toast(msg);
    // Limpia el parámetro de la URL sin recargar.
    params.delete("pago");
    const qs = params.toString();
    const clean = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
    window.history.replaceState({}, "", clean);
  }

  /* ─── MI CONSOLA (panel privado) ─── */
  function initConsola() {
    const consola = document.getElementById("consola");
    if (!consola || !window.DCAuth) return;
    const body = consola.querySelector("[data-consola-body]");

    function close() {
      consola.classList.remove("is-open");
      consola.setAttribute("aria-hidden", "true");
      document.body.classList.remove("consola-open");
    }

    async function open() {
      if (!window.DCAuth.isAuthenticated()) { window.DCAuth.openModal("login"); return; }
      const user = window.DCAuth.getUser();
      const nameEl = consola.querySelector("[data-consola-name]");
      if (nameEl && user) nameEl.textContent = (user.full_name || "atleta").trim().split(/\s+/)[0];
      consola.classList.add("is-open");
      consola.setAttribute("aria-hidden", "false");
      document.body.classList.add("consola-open");
      await load();
    }

    async function load() {
      body.innerHTML = '<p class="consola-state">Cargando tus compras…</p>';
      try {
        const res = await window.DCAuth.fetchAuthed("/me/purchases");
        if (res.status === 401) { close(); window.DCAuth.openModal("login"); return; }
        if (!res.ok) { body.innerHTML = '<p class="consola-state">No se pudieron cargar tus compras. Intenta más tarde.</p>'; return; }
        render(await res.json());
      } catch (e) {
        body.innerHTML = '<p class="consola-state">No se pudo conectar con el servidor.</p>';
      }
    }

    function render(items) {
      if (!Array.isArray(items) || !items.length) {
        body.innerHTML = '<div class="consola-state"><p class="consola-empty-title">Aún no tienes compras</p><p>Cuando adquieras el Volumen 1 aparecerá aquí para descargar.</p></div>';
        return;
      }
      const cards = items.map(p => {
        const cover = (p.product && p.product.cover_image_url) || "assets/img/covers/vol1-presentacion.jpg";
        const title = (p.product && p.product.title) || "Producto";
        const fecha = p.purchased_at ? new Date(p.purchased_at).toLocaleDateString("es-MX", { year: "numeric", month: "short", day: "numeric" }) : "";
        const action = p.can_download
          ? `<button class="consola-dl" data-dl="${p.id}" data-slug="${p.product ? p.product.slug : "descarga"}">↓ Descargar</button>`
          : '<span class="consola-card-meta">Procesando…</span>';
        return `<article class="consola-card">
            <img class="consola-card-cover" src="${cover}" alt="" loading="lazy" />
            <div>
              <h3 class="consola-card-title">${title}</h3>
              <p class="consola-card-meta"><span class="ok">● Compra aprobada</span>${fecha ? " · " + fecha : ""}</p>
              ${action}
            </div>
          </article>`;
      }).join("");
      body.innerHTML = `<div class="consola-grid">${cards}</div>`;
    }

    // Navegadores internos de apps (Instagram, Facebook, etc.) NO permiten
    // descargar archivos (fallan con "No se puede cargar la página"). En esos
    // casos guiamos al cliente a abrir la página en su navegador real.
    function isInAppBrowser() {
      const ua = navigator.userAgent || "";
      return /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|Twitter|TikTok|musical_ly|Snapchat|Pinterest|MicroMessenger/i.test(ua);
    }

    async function downloadItem(id, slug, btn) {
      if (isInAppBrowser()) {
        alert(
          "Estás viendo la página dentro de otra app (por ejemplo Instagram), que no permite descargar archivos.\n\n" +
          "Para descargar tus guías:\n" +
          "1. Toca el menú (⋮ o ⋯) arriba a la derecha.\n" +
          "2. Elige \"Abrir en el navegador\" (Chrome o Safari).\n" +
          "3. Inicia sesión con tu correo y descarga desde \"Mi Consola\".\n\n" +
          "Si tienes cualquier problema, escríbenos a contacto@dcentrenamiento.com y te ayudamos."
        );
        return;
      }
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Descargando…";
      try {
        const res = await window.DCAuth.fetchAuthed("/downloads/" + id);
        if (!res.ok) { window.DCAuth.toast && window.DCAuth.toast("No se pudo descargar. Intenta de nuevo."); return; }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = (slug || "descarga") + ".zip";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } catch (e) {
        window.DCAuth.toast && window.DCAuth.toast("Error de conexión.");
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }

    consola.addEventListener("click", e => {
      if (e.target.closest("[data-consola-close]")) { close(); return; }
      const dl = e.target.closest("[data-dl]");
      if (dl) downloadItem(dl.getAttribute("data-dl"), dl.getAttribute("data-slug"), dl);
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && consola.classList.contains("is-open")) close();
    });

    // Expuesto para que el menú "Mi Consola" (auth.js) lo abra.
    window.DCConsola = { open: open, close: close };
  }

  /* ─── Catálogo dinámico (Fase 2) ───
     Trae los productos del backend y rellena los precios visibles a partir del
     `slug`, de modo que la base de datos sea la única fuente de verdad. Si el
     backend no responde, se conservan los valores escritos en el HTML. */
  function formatMoney(value) {
    var n = parseFloat(value);
    if (isNaN(n)) return null;
    var hasCents = Math.round(n * 100) % 100 !== 0;
    return "$" + n.toLocaleString("en-US", {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2,
    });
  }

  function applyProduct(el, product) {
    // Guardamos el precio base para que initDiscount pueda calcular el descuento.
    if (product.price != null) el.dataset.basePrice = product.price;
    var amount = el.querySelector("[data-price-amount]");
    if (amount) {
      var f = formatMoney(product.price);
      if (f) amount.textContent = f;
    }
    var old = el.querySelector("[data-price-old]");
    if (old) {
      var fo = product.compare_at_price ? formatMoney(product.compare_at_price) : null;
      if (fo) { old.textContent = fo; old.hidden = false; }
      else { old.hidden = true; }
    }
    var cur = el.querySelector("[data-price-cur]");
    if (cur && product.currency) cur.textContent = product.currency;
  }

  function initCatalog() {
    var slots = document.querySelectorAll("[data-product]");
    if (!slots.length) return;
    var apiBase = (window.DCAuth && window.DCAuth.apiBase) || "http://localhost:8000";
    fetch(apiBase + "/products")
      .then(function (res) { return res.ok ? res.json() : Promise.reject(res.status); })
      .then(function (products) {
        var bySlug = {};
        products.forEach(function (p) { bySlug[p.slug] = p; });
        slots.forEach(function (el) {
          var p = bySlug[el.getAttribute("data-product")];
          if (p) applyProduct(el, p);
        });
        // Avisa a initDiscount que ya están los precios base cargados.
        document.dispatchEvent(new CustomEvent("dc-catalog-ready"));
      })
      .catch(function () {
        // Backend caído: se mantienen los precios del HTML como respaldo.
      });
  }

  /* ─── DESCUENTO DE BIENVENIDA (banner + precio del e-book) ─── */
  function initDiscount() {
    function fmtDate(iso) {
      try {
        return new Date(iso).toLocaleDateString("es-MX", {
          day: "numeric", month: "long", year: "numeric",
        });
      } catch (e) { return ""; }
    }
    function money(n) {
      var cents = Math.round(n * 100) % 100 !== 0;
      return "$" + n.toLocaleString("es-MX", {
        minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2,
      });
    }
    function applyEbook(pct) {
      var block = document.querySelector('.vol-offer-price[data-product="volumen-1"]');
      if (!block) return;
      var amountEl = block.querySelector("[data-price-amount]");
      if (!amountEl) return;
      // Base: del dataset (catálogo) o del texto actual la primera vez.
      if (!block.dataset.basePrice) {
        var parsed = parseFloat((amountEl.textContent || "").replace(/[^0-9.]/g, ""));
        if (parsed) block.dataset.basePrice = String(parsed);
      }
      var base = parseFloat(block.dataset.basePrice);
      if (!base) return;
      var strike = block.querySelector(".vol-price-strike");
      var note = block.parentNode.querySelector("[data-vol-discount-note]");
      if (pct > 0) {
        var discounted = Math.round(base * (100 - pct)) / 100;
        if (!strike) {
          strike = document.createElement("span");
          strike.className = "vol-price-strike";
          block.insertBefore(strike, amountEl);
        }
        strike.textContent = money(base);
        amountEl.textContent = money(discounted);
        if (note) { note.textContent = "🎟️ " + pct + "% de descuento aplicado"; note.hidden = false; }
      } else {
        if (strike) strike.remove();
        amountEl.textContent = money(base);
        if (note) note.hidden = true;
      }
    }
    function apply(user) {
      var pct = user && user.active_discount ? user.active_discount : 0;
      var banner = document.querySelector("[data-discount-banner]");
      if (banner) {
        if (pct > 0) {
          var hasta = user.discount_expires_at ? " hasta el " + fmtDate(user.discount_expires_at) : "";
          banner.innerHTML =
            "🎟️ Tienes <strong>" + pct + "% de descuento</strong> en todos los servicios " +
            "(e-books, asesorías y mentorías)" + hasta + ".";
          banner.hidden = false;
        } else {
          banner.hidden = true;
        }
      }
      applyEbook(pct);
    }
    document.addEventListener("dc-auth-change", function (e) {
      apply(e.detail && e.detail.user);
    });
    document.addEventListener("dc-catalog-ready", function () {
      apply(window.DCAuth && window.DCAuth.getUser ? window.DCAuth.getUser() : null);
    });
    if (window.DCAuth && window.DCAuth.getUser) apply(window.DCAuth.getUser());
  }

  /* ─── HERRAMIENTA GRATUITA (candado por registro) ─── */
  function initToolGate() {
    var A = window.DCAuth;
    var authed = A && A.isAuthenticated && A.isAuthenticated();

    // Clic en "Abrir calculadora": con sesión navega normal; sin sesión, abre registro.
    document.addEventListener("click", function (e) {
      var link = e.target.closest("[data-tool-open]");
      if (!link) return;
      if (window.DCAuth && window.DCAuth.isAuthenticated && window.DCAuth.isAuthenticated()) return;
      e.preventDefault();
      if (window.DCAuth && window.DCAuth.openModal) window.DCAuth.openModal("register");
      if (window.DCAuth && window.DCAuth.toast) window.DCAuth.toast("Crea tu cuenta gratis para usar la calculadora.");
    });

    // Si ya hay sesión, ajusta la nota del botón.
    if (authed) {
      document.querySelectorAll("[data-tool-note]").forEach(function (n) {
        n.textContent = "✓ Tienes acceso — ¡úsala cuando quieras!";
      });
    }

    // Si el usuario vino de la calculadora sin cuenta (?auth=registro), abre el registro.
    try {
      var params = new URLSearchParams(location.search);
      if (params.get("auth") === "registro") {
        if (window.DCAuth && window.DCAuth.openModal) window.DCAuth.openModal("register");
        if (window.DCAuth && window.DCAuth.toast) window.DCAuth.toast("Crea tu cuenta gratis para usar la calculadora.");
        params.delete("auth"); params.delete("next");
        var q = params.toString();
        history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
      }
    } catch (err) {}
  }

  /* ─── BOOT ─── */
  function boot() {
    safe(initNav, "initNav");
    safe(initSmoothScroll, "initSmoothScroll");
    safe(initHeroEntrance, "initHeroEntrance");
    safe(initMouseGradient, "initMouseGradient");
    safe(initInstagramStat, "initInstagramStat");
    safe(initReveals, "initReveals");
    safe(initCountUp, "initCountUp");
    safe(initScrollAnimations, "initScrollAnimations");
    safe(initCardTilt, "initCardTilt");
    safe(initContactForm, "initContactForm");
    safe(initEntrevistaPlanParam, "initEntrevistaPlanParam");
    safe(initEntrevistaClientLink, "initEntrevistaClientLink");
    safe(initEntrevistaAccordion, "initEntrevistaAccordion");
    safe(initEntrevistaSteppers, "initEntrevistaSteppers");
    safe(initEntrevistaDays, "initEntrevistaDays");
    safe(initEntrevistaScales, "initEntrevistaScales");
    safe(initEntrevistaProgress, "initEntrevistaProgress");
    safe(initEntrevistaForm, "initEntrevistaForm");
    safe(initTabs, "initTabs");
    safe(initScrollRail, "initScrollRail");
    safe(initScrollProgress, "initScrollProgress");
    safe(initCursorGlow, "initCursorGlow");
    safe(initTimeline, "initTimeline");
    safe(initStickyCta, "initStickyCta");
    safe(initCredits, "initCredits");
    safe(initCoverflow, "initCoverflow");
    safe(initLeadForm, "initLeadForm");
    safe(initCatalog, "initCatalog");
    safe(initVolBuy, "initVolBuy");
    safe(initPagoReturn, "initPagoReturn");
    safe(initConsola, "initConsola");
    safe(initToolGate, "initToolGate");
    safe(initDiscount, "initDiscount");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
