/* ==========================================================================
   main.js – Interaktionen & Animationen
   Jede Funktion ist ein eigenständiges Modul und wird unten in init()
   gestartet. Funktionen prüfen selbst, ob ihre Elemente vorhanden sind,
   daher kann dieselbe Datei auf allen Unterseiten genutzt werden.
   ========================================================================== */

(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* ------------------------------------------------------------------------
     Farbschema (hell / dunkel) – Auswahl wird gespeichert
     ------------------------------------------------------------------------ */
  function initThemeToggle() {
    const toggle = $(".theme-toggle");
    if (!toggle) return;

    toggle.addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch (_) {
        /* Speichern nicht möglich (z. B. privater Modus) – ignorieren */
      }
    });
  }

  /* ------------------------------------------------------------------------
     Header: Hintergrund beim Scrollen, Ausblenden beim Runterscrollen,
     Fortschrittsbalken und Zurück-nach-oben-Button
     ------------------------------------------------------------------------ */
  function initScrollEffects() {
    const header = $(".header");
    const progress = $(".scroll-progress");
    const toTop = $(".to-top");
    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;

      if (header) {
        header.classList.toggle("is-scrolled", y > 20);
        const menuOpen = header.classList.contains("menu-open");
        header.classList.toggle("is-hidden", !menuOpen && y > lastY && y > 400);
      }
      if (progress) progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      if (toTop) toTop.classList.toggle("is-visible", y > 600);

      lastY = y;
      ticking = false;
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(update);
          ticking = true;
        }
      },
      { passive: true }
    );
    update();

    toTop?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });
  }

  /* ------------------------------------------------------------------------
     Mobile Navigation
     ------------------------------------------------------------------------ */
  function initMobileNav() {
    const toggle = $(".nav-toggle");
    const nav = $(".nav");
    const header = $(".header");
    if (!toggle || !nav) return;

    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
      nav.classList.toggle("is-open", open);
      header?.classList.toggle("menu-open", open);
      document.body.classList.toggle("is-locked", open);
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    // Menü schließen bei Klick auf einen Link, Escape oder Wechsel auf Desktop
    $$("a", nav).forEach((link) => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => {
      if (e.matches) setOpen(false);
    });
  }

  /* ------------------------------------------------------------------------
     Aktiven Menüpunkt beim Scrollen hervorheben
     ------------------------------------------------------------------------ */
  function initActiveLinks() {
    const links = $$('.nav__link[href^="#"]');
    if (!links.length || !("IntersectionObserver" in window)) return;

    const map = new Map(
      links
        .map((link) => [document.getElementById(link.getAttribute("href").slice(1)), link])
        .filter(([section]) => section)
    );

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((l) => l.classList.remove("is-active"));
          map.get(entry.target)?.classList.add("is-active");
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );

    map.forEach((_, section) => observer.observe(section));
  }

  /* ------------------------------------------------------------------------
     Scroll-Reveal: Elemente mit [data-reveal] erscheinen beim Scrollen
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = $$("[data-reveal], .process");
    if (!items.length) return;

    items.forEach((el) => {
      const delay = el.dataset.revealDelay;
      if (delay) el.style.setProperty("--reveal-delay", `${delay}ms`);
    });

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-revealed", "is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed", "is-visible");
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
    );

    items.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     Hero: Überschrift Wort für Wort einblenden + gestaffelte Intro-Elemente
     ------------------------------------------------------------------------ */
  function initHeroIntro() {
    $$(".hero [data-intro]").forEach((el) => {
      el.style.setProperty("--intro-delay", `${el.dataset.intro || 0}ms`);
    });

    const title = $("[data-split]");
    if (!title || prefersReducedMotion) return;

    let index = 0;
    const wrapWords = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const fragment = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              fragment.append(document.createTextNode(" "));
              return;
            }
            const outer = document.createElement("span");
            const inner = document.createElement("span");
            outer.className = "split-word";
            inner.textContent = part;
            inner.style.setProperty("--word-delay", `${150 + index++ * 70}ms`);
            outer.append(inner);
            fragment.append(outer);
          });
          child.replaceWith(fragment);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          wrapWords(child);
        }
      });
    };

    title.setAttribute("aria-label", title.textContent.trim().replace(/\s+/g, " "));
    wrapWords(title);
    $$(".split-word", title).forEach((w) => w.setAttribute("aria-hidden", "true"));
  }

  /* ------------------------------------------------------------------------
     Zähler-Animation für Kennzahlen  <span data-count="120" data-suffix="+">
     ------------------------------------------------------------------------ */
  function initCounters() {
    const counters = $$("[data-count]");
    if (!counters.length) return;

    const format = (n) => n.toLocaleString("de-DE");
    const animate = (el) => {
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      const duration = 1800;
      const start = performance.now();

      const step = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        el.textContent = format(Math.round(target * eased)) + suffix;
        if (progress < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      counters.forEach((el) => (el.textContent = format(Number(el.dataset.count)) + (el.dataset.suffix || "")));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animate(entry.target);
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     Karten: Lichtschein folgt der Maus
     ------------------------------------------------------------------------ */
  function initCardGlow() {
    if (!window.matchMedia("(hover: hover)").matches) return;

    $$(".card--glow").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
        card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Hero-Grafik: leichter 3D-Effekt (Parallax) mit der Maus
     ------------------------------------------------------------------------ */
  function initParallax() {
    const visual = $(".hero__visual");
    if (!visual || prefersReducedMotion || !window.matchMedia("(hover: hover)").matches) return;

    const mockup = $(".mockup", visual);
    visual.addEventListener("pointermove", (e) => {
      const rect = visual.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      mockup.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
    });
    visual.addEventListener("pointerleave", () => {
      mockup.style.transform = "";
    });
  }

  /* ------------------------------------------------------------------------
     Projekt-Filter
     ------------------------------------------------------------------------ */
  function initProjectFilter() {
    const buttons = $$(".filter-btn");
    const projects = $$(".project");
    if (!buttons.length || !projects.length) return;

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const filter = button.dataset.filter;

        buttons.forEach((b) => {
          const active = b === button;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });

        projects.forEach((project) => {
          const match = filter === "all" || project.dataset.category === filter;
          project.classList.remove("is-filtering-in");
          project.classList.toggle("is-hidden", !match);
          if (match) {
            void project.offsetWidth; // Animation neu starten
            project.classList.add("is-filtering-in");
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     FAQ: immer nur eine Antwort gleichzeitig geöffnet
     ------------------------------------------------------------------------ */
  function initFaq() {
    const items = $$(".faq__item");
    items.forEach((item) => {
      item.addEventListener("toggle", () => {
        if (!item.open) return;
        items.forEach((other) => {
          if (other !== item) other.open = false;
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Kontaktformular: Validierung im Browser
     Hinweis: Zum echten Versand muss ein Formular-Dienst oder Backend
     angebunden werden (siehe README.md).
     ------------------------------------------------------------------------ */
  function initContactForm() {
    const form = $("#contact-form");
    if (!form) return;

    const status = $(".form__status", form);
    const rules = {
      name: (v) => (v.trim().length >= 2 ? "" : "Bitte geben Sie Ihren Namen ein."),
      email: (v) =>
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
      message: (v) => (v.trim().length >= 10 ? "" : "Die Nachricht sollte mindestens 10 Zeichen lang sein."),
      privacy: (_, field) => (field.checked ? "" : "Bitte stimmen Sie der Datenschutzerklärung zu."),
    };

    const validateField = (field) => {
      const rule = rules[field.name];
      if (!rule) return true;
      const message = rule(field.value, field);
      const group = field.closest(".form__group, .form__checkbox");
      const error = group?.querySelector(".form__error") || group?.nextElementSibling;
      group?.classList.toggle("has-error", Boolean(message));
      field.setAttribute("aria-invalid", String(Boolean(message)));
      if (error?.classList.contains("form__error")) error.textContent = message;
      return !message;
    };

    $$("input, textarea", form).forEach((field) => {
      field.addEventListener("blur", () => validateField(field));
      field.addEventListener("input", () => {
        if (field.getAttribute("aria-invalid") === "true") validateField(field);
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = $$("input, textarea", form);
      const valid = fields.map(validateField).every(Boolean);

      if (!valid) {
        fields.find((f) => f.getAttribute("aria-invalid") === "true")?.focus();
        return;
      }

      const submit = $('button[type="submit"]', form);
      const label = submit.innerHTML;
      submit.disabled = true;
      submit.textContent = "Wird gesendet …";

      try {
        // Ist im HTML ein action-Attribut gesetzt (z. B. Formspree), wird
        // dorthin gesendet. Ohne action wird der Versand nur simuliert.
        if (form.action && form.getAttribute("action")) {
          const response = await fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
          });
          if (!response.ok) throw new Error("Versand fehlgeschlagen");
        } else {
          await new Promise((resolve) => setTimeout(resolve, 900));
        }

        form.reset();
        showStatus("success", "Vielen Dank! Ihre Nachricht wurde gesendet – wir melden uns in Kürze.");
      } catch (_) {
        showStatus("error", "Leider ist etwas schiefgelaufen. Bitte versuchen Sie es später erneut.");
      } finally {
        submit.disabled = false;
        submit.innerHTML = label;
      }
    });

    function showStatus(type, text) {
      if (!status) return;
      status.hidden = false;
      status.className = `form__status form__status--${type}`;
      status.textContent = text;
    }
  }

  /* ------------------------------------------------------------------------
     Aktuelles Jahr im Footer
     ------------------------------------------------------------------------ */
  function initYear() {
    $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  }

  /* ------------------------------------------------------------------------
     Start
     ------------------------------------------------------------------------ */
  function init() {
    initThemeToggle();
    initScrollEffects();
    initMobileNav();
    initActiveLinks();
    initHeroIntro();
    initReveal();
    initCounters();
    initCardGlow();
    initParallax();
    initProjectFilter();
    initFaq();
    initContactForm();
    initYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
