/* Materia Hub: one maintained page, three languages, no navigation on switch. */
(() => {
  "use strict";
  const LANGUAGES = ["el", "en", "pt"];
  const PAGE_NAMES = new Set([
    "index.html", "solutions.html", "marine-hospitality-floor.html", "designers.html", "pods.html",
    "wall-to-wall-carpet.html", "carpet-tiles.html",
    "floorvisualizer.html", "privacy-policy.html", "terms-of-use.html",
    "cookie-policy.html", "thank-you.html"
  ]);
  const STORAGE_KEY = "materia_language";
  const dictionaries = window.MateriaPageTranslations || {};
  const normalize = value => value === "pt-PT" ? "pt" : value;
  const pathLanguage = /^\/(en|pt)(?:\/|$)/.exec(location.pathname)?.[1] || "el";
  const pageLanguage = normalize(document.documentElement.dataset.siteLocale ||
    document.documentElement.lang || pathLanguage);
  let language = LANGUAGES.includes(pageLanguage) ? pageLanguage : pathLanguage;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGUAGES.includes(saved)) language = saved;
  } catch (_) { /* The page remains usable when browser storage is disabled. */ }

  function t(key) {
    return dictionaries[language]?.[key] ?? dictionaries.el?.[key] ?? key;
  }

  function hasKey(key) {
    return Object.prototype.hasOwnProperty.call(dictionaries[language] || {}, key) ||
      Object.prototype.hasOwnProperty.call(dictionaries.el || {}, key);
  }

  function pageName(pathname) {
    return pathname.replace(/^\/(?:en|pt)(?=\/|$)/, "").split("/").filter(Boolean).pop() || "index.html";
  }

  function languageRoot(lang = language) {
    return lang === "el" ? "/" : `/${lang}/`;
  }

  function localizedHref(raw, lang = language) {
    if (!raw || raw.startsWith("#") || /^(?:mailto:|tel:|data:|javascript:)/i.test(raw)) return raw;
    let url;
    try { url = new URL(raw, location.href); } catch (_) { return raw; }
    if (url.origin !== location.origin && !/^https?:\/\/(?:www\.)?materiahub\.gr$/.test(url.origin)) return raw;
    if (/^\/articles(?:\/(?:en|pt))?(?:\/(?:index\.html?)?)?$/.test(url.pathname)) {
      const articlesRoot = lang === "el" ? "/articles/" : `/articles/${lang}/`;
      return articlesRoot + url.search + url.hash;
    }
    const clean = url.pathname.replace(/^\/(?:en|pt)(?=\/|$)/, "") || "/";
    if (!/^\/(?:[^/]+\.html)?$/.test(clean)) return raw;
    const file = clean === "/" ? "index.html" : clean.slice(1);
    if (!PAGE_NAMES.has(file)) return raw;
    if (file === pageName(location.pathname) && url.hash && !url.search) return url.hash;
    return languageRoot(lang) + (file === "index.html" ? "" : file) + url.search + url.hash;
  }

  function localizeLinks(root = document) {
    root.querySelectorAll("a[href]").forEach(link => {
      if (link.hasAttribute("data-language")) return;
      const current = link.getAttribute("href");
      const next = localizedHref(current);
      if (next !== current) link.setAttribute("href", next);
    });
  }

  function apply(root = document) {
    root.querySelectorAll("[data-i18n]").forEach(element => {
      const key = element.dataset.i18n;
      if (!hasKey(key)) return;
      const value = t(key);
      // Only authored, local translations reach innerHTML. Inputs and stateful
      // widgets are never marked as translated containers.
      if (element.tagName === "TITLE" || element.tagName === "SCRIPT") {
        if (element.textContent !== value) element.textContent = value;
      } else if (element.innerHTML !== value) {
        element.innerHTML = value;
      }
    });
    root.querySelectorAll("*").forEach(element => {
      for (const attribute of [...element.attributes]) {
        if (!attribute.name.startsWith("data-i18n-")) continue;
        const name = attribute.name.slice("data-i18n-".length);
        if (name && hasKey(attribute.value)) element.setAttribute(name, t(attribute.value));
      }
    });
    document.documentElement.lang = language === "pt" ? "pt-PT" : language;
    document.documentElement.dataset.currentLanguage = language;
    localizeLinks(root);
    // Keep the existing submission endpoint and every user-entered value.
    // Only the form's return page and source URL follow the selected language.
    root.querySelectorAll('form[action*="formsubmit.co"]').forEach(form => {
      const next = form.querySelector('input[name="_next"]');
      if (next) next.value = `https://materiahub.gr${languageRoot()}thank-you.html`;
      const subject = form.querySelector('input[name="_subject"]');
      if (subject) subject.value = {
        el: 'Νέο μήνυμα από το Materia Hub',
        en: 'New message from Materia Hub (English website)',
        pt: 'Nova mensagem da Materia Hub (website em Português)'
      }[language];
      const source = form.querySelector('input[name="_url"]');
      if (source) source.value = `https://materiahub.gr${languageRoot()}`;
    });
    document.querySelectorAll("[data-language]").forEach(link => {
      if (link.dataset.language === language) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function setLanguage(next, options = {}) {
    next = normalize(next);
    if (!LANGUAGES.includes(next)) return false;
    const previousLanguage = language;
    language = next;
    if (options.persist !== false) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (_) { /* In-memory choice still works. */ }
    }
    if (previousLanguage !== next) {
      apply();
      document.dispatchEvent(new CustomEvent("materia:languagechange", {
        bubbles: true,
        detail: { language: next, previousLanguage }
      }));
    }
    return true;
  }

  window.MateriaI18n = Object.freeze({
    getLanguage: () => language,
    setLanguage,
    t,
    apply,
    localizeLinks,
    localizedHref,
    languageRoot
  });

  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[data-language]");
    if (!link || event.defaultPrevented || event.button > 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!LANGUAGES.includes(link.dataset.language)) return;
    event.preventDefault();
    const inSwitcher = Boolean(link.closest(".language-switcher"));
    setLanguage(link.dataset.language);
    document.querySelectorAll(".language-switcher[open]").forEach(menu => menu.removeAttribute("open"));
    if (inSwitcher) document.querySelector(".language-current")?.focus({ preventScroll: true });
  });

  window.addEventListener("storage", event => {
    if (event.key === STORAGE_KEY && LANGUAGES.includes(event.newValue)) {
      setLanguage(event.newValue, { persist: false });
    }
  });

  // Deferred execution means the document exists before any widget is wired up.
  apply();
})();
