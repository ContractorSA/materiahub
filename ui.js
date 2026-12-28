/* Shared, dependency-free markup for the browser and the static build. */
(() => {
  "use strict";
  function header(currentLanguage, pathname = "/", search = "", hash = "", articleRoutes) {

  /*
   * Θεωρούμε ως homepage:
   *
   * /
   * /index.html
   * /en/
   * /en
   * /en/index.html
   * /pt/
   * /pt
   * /pt/index.html
   */

  const rootPagePath =
    pathname.replace(/^\/(?:en|pt)(?=\/|$)/, "").toLowerCase() || "/";

  const currentFile =
    pathname.split("/").filter(Boolean).pop()?.toLowerCase() || "index.html";

  const isHomePage =
    ["/", "/index.html", "/index.htm"].includes(rootPagePath);

  const isArticlesPage =
    /^\/articles(?:\/|$)/.test(pathname);

  const isArticlesIndex =
    /^\/articles(?:\/(?:en|pt))?(?:\/(?:index\.html?)?)?$/.test(pathname);

  /*
   * Ελληνική αρχική:
   * /
   *
   * Αγγλική αρχική:
   * /en/
   *
   * Πορτογαλική αρχική:
   * /pt/
   */

  const languageRoot =
    currentLanguage === "en"
      ? "/en/"
      : currentLanguage === "pt"
        ? "/pt/"
        : "/";

  /* ========================================
     NAVIGATION LINKS
  ======================================== */

  const homeLink =
    isHomePage
      ? "#top"
      : `${languageRoot}#top`;

  const aboutLink =
    isHomePage
      ? "#about"
      : `${languageRoot}#about`;

  const solutionsLink =
    `${languageRoot}solutions.html`;

  const raisedFloorsLink =
    "https://apptecsopraelevati.it/uploads/689_apptec-technical-catalog-2019.pdf";

  const wallToWallCarpetLink =
    `${languageRoot}wall-to-wall-carpet.html`;

  const carpetTilesLink =
    `${languageRoot}carpet-tiles.html`;

  const pageCurrent = file =>
    !isArticlesPage && currentFile === file ? 'aria-current="page"' : "";

  const marineFloorPage = "marine-hospitality-floor.html";
  const marineFloorItem = `<a href="${languageRoot}${marineFloorPage}" lang="en" ${pageCurrent(marineFloorPage)}>MARINE/HOSPITALITY FLOOR</a>`;

  const flooringCurrent =
    pageCurrent("solutions.html") || pageCurrent(marineFloorPage)
      ? 'aria-current="location"'
      : "";

  const carpetsCurrent =
    pageCurrent("wall-to-wall-carpet.html") || pageCurrent("carpet-tiles.html")
      ? 'aria-current="location"'
      : "";

  const podsLink =
    `${languageRoot}pods.html`;

  const contactLink =
    isHomePage
      ? "#contact"
      : `${languageRoot}#contact`;

  const floorVisualizerLink =
    `${languageRoot}floorvisualizer.html`;

  const designersLink =
    `${languageRoot}designers.html`;

  const articlesRoot = lang =>
    lang === "el" ? "/articles/" : `/articles/${lang}/`;

  const articlesLink = articlesRoot(currentLanguage);

  const articlesCurrent = isArticlesPage
    ? `aria-current="${isArticlesIndex ? "page" : "location"}"`
    : "";

  /* ========================================
     LANGUAGE SWITCH LINKS
  ======================================== */

  /*
   * Κρατάμε το ίδιο filename όταν αλλάζει
   * η γλώσσα.
   *
   * Παράδειγμα:
   *
   * /pods.html
   * /en/pods.html
   * /pt/pods.html
   */

  const pageFile =
    isHomePage
      ? ""
      : currentFile;

  const urlExtras =
    `${search}${hash}`;

  // Article translations may use different slugs. If a map is unavailable,
  // keep the language switch inside the corresponding articles index.
  const articleLanguageLink = lang => {
    const route = articleRoutes?.[lang];
    const safeRoute = typeof route === "string" &&
      /^\/articles\/[^?\#"'<>\\\s]*$/.test(route)
      ? route
      : articlesRoot(lang);
    return `${safeRoute.replace(/&/g, "&amp;")}${urlExtras}`;
  };

  const greekLanguageLink =
    isArticlesPage ? articleLanguageLink("el") : `/${pageFile}${urlExtras}`;

  const englishLanguageLink =
    isArticlesPage ? articleLanguageLink("en") : `/en/${pageFile}${urlExtras}`;

  const portugueseLanguageLink =
    isArticlesPage ? articleLanguageLink("pt") : `/pt/${pageFile}${urlExtras}`;

  /* ========================================
     LANGUAGE DATA
  ======================================== */

  const languageData = {
    el: {
      code: "EL",
      flag: "/images/flag-gr.svg"
    },

    en: {
      code: "EN",
      flag: "/images/flag-gb.svg"
    },

    pt: {
      code: "PT",
      flag: "/images/flag-pt.svg"
    }
  };

  const currentLanguageData =
    languageData[currentLanguage];

  /* ========================================
     TRANSLATED HEADER LABELS
  ======================================== */

  const translations = {
    el: {
      home: "Materia Hub - Αρχική",
      phone: "Τηλέφωνο",
      navigation: "Κύρια πλοήγηση",
      mobileNavigation: "Πλοήγηση κινητού",
      company: "Η εταιρεία",
      solutions: "Δάπεδα",
      raisedFloors: "Υπερυψωμένα δάπεδα",
      designers: "Arch Materia",
      pods: "PODS",
      visualizer: "Floor Visualizer",
      articles: "Άρθρα",
      contact: "Επικοινωνία",
      menu: "MENU",
      openMenu: "Άνοιγμα μενού",
      changeLanguage: "Αλλαγή γλώσσας"
    },

    en: {
      home: "Materia Hub - Home",
      phone: "Phone",
      navigation: "Main navigation",
      mobileNavigation: "Mobile navigation",
      company: "Company",
      solutions: "Flooring",
      raisedFloors: "Raised Floors",
      designers: "Arch Materia",
      pods: "Pods",
      visualizer: "Floor Visualizer",
      articles: "Articles",
      contact: "Contact",
      menu: "MENU",
      openMenu: "Open menu",
      changeLanguage: "Change language"
    },

    pt: {
      home: "Materia Hub - Início",
      phone: "Telefone",
      navigation: "Navegação principal",
      mobileNavigation: "Navegação móvel",
      company: "Empresa",
      solutions: "Pavimentos",
      raisedFloors: "Pavimentos sobrelevados",
      designers: "Arch Materia",
      pods: "Pods",
      visualizer: "Visualizador de Pavimentos",
      articles: "Artigos",
      contact: "Contacto",
      menu: "MENU",
      openMenu: "Abrir menu",
      changeLanguage: "Alterar idioma"
    }
  };

  const labels =
    translations[currentLanguage];

  /* ========================================
     HEADER HTML
  ======================================== */


    return `

<div class="company-topbar" data-topbar>

  <div class="company-topbar-inner">




    <span
      class="company-topbar-separator"
      aria-hidden="true"
    ></span>


    <a
      class="company-topbar-item"
      href="tel:+302106232650"
      aria-label="${labels.phone} +30 210 6232650"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M7.2 3.5 4.8 5.9c-.7.7-.8 1.8-.3 2.7 2.3 4.5 6.4 8.6 10.9 10.9.9.5 2 .4 2.7-.3l2.4-2.4c.5-.5.6-1.3.2-1.9l-2-3c-.4-.6-1.2-.8-1.8-.5l-2.4 1.2a1.3 1.3 0 0 1-1.5-.2l-1.4-1.4-1.4-1.4A1.3 1.3 0 0 1 10 8.1l1.2-2.4c.3-.6.1-1.4-.5-1.8l-3-2c-.6-.4-1.4-.3-1.9.2Z"></path>
      </svg>

      <span>+30 210 6232650</span>
    </a>


    <span
      class="company-topbar-separator"
      aria-hidden="true"
    ></span>


    <a
      class="company-topbar-item"
      href="mailto:info@materiahub.gr"
      aria-label="Email info@materiahub.gr"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="5"
          width="18"
          height="14"
          rx="1"
        ></rect>

        <path d="m4 7 8 6 8-6"></path>
      </svg>

      <span>info@materiahub.gr</span>
    </a>
    <span
      class="company-topbar-separator"
      aria-hidden="true"
    ></span>

    <a
      class="company-topbar-item company-topbar-social"
      href="https://www.linkedin.com/company/materia-hub/"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Materia Hub — LinkedIn"
      title="LinkedIn"
    >
<svg
  viewBox="0 0 24 24"
  aria-hidden="true"
>
  <rect
    x="3"
    y="3"
    width="18"
    height="18"
    rx="2"
    fill="#0A66C2"
    stroke="none"
  ></rect>

  <path
    d="M8 10v7"
    stroke="#FFFFFF"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    fill="none"
  ></path>

  <circle
    cx="8"
    cy="7.5"
    r="1"
    fill="#FFFFFF"
  ></circle>

  <path
    d="M12 17v-7"
    stroke="#FFFFFF"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    fill="none"
  ></path>

  <path
    d="M12 13a3 3 0 0 1 6 0v4"
    stroke="#FFFFFF"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    fill="none"
  ></path>
</svg>
    </a>

    <a
      class="company-topbar-item company-topbar-social"
      href="https://www.instagram.com/materiahub.gr"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Materia Hub — Instagram"
      title="Instagram"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id="topbar-instagram" x1="10%" y1="100%" x2="90%" y2="0%">
            <stop offset="0%" stop-color="#ffce54"></stop>
            <stop offset="32%" stop-color="#ff543e"></stop>
            <stop offset="65%" stop-color="#dc1987"></stop>
            <stop offset="100%" stop-color="#7042dd"></stop>
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="18" height="18" rx="5" fill="url(#topbar-instagram)" stroke="none"></rect>
        <rect x="6" y="6" width="12" height="12" rx="3.5" stroke="#fff"></rect>
        <circle cx="12" cy="12" r="3" stroke="#fff"></circle>
        <circle cx="15.7" cy="8.3" r="0.9" fill="#fff" stroke="none"></circle>
      </svg>
    </a>
  </div>

</div>


<header class="site-header" data-header>

  <a
    class="brand"
    href="${homeLink}"
    aria-label="${labels.home}"
  >
    <img
      src="/images/materiahublogo.png"
      alt="Materia Hub Logo"
      class="brand-logo"
    >
  </a>


  <nav
    class="desktop-nav"
    aria-label="${labels.navigation}"
  >

    <a href="${aboutLink}">
      ${labels.company}
    </a>

    <div class="flooring-dropdown" data-flooring-dropdown data-nav-dropdown="flooring">
      <button
        type="button"
        class="flooring-trigger"
        id="flooring-desktop-trigger"
        data-nav-trigger
        aria-expanded="false"
        aria-controls="flooring-desktop-menu"
        ${flooringCurrent}
      >
        ${labels.solutions}
        <span class="flooring-chevron" aria-hidden="true"></span>
      </button>

      <div class="flooring-menu" id="flooring-desktop-menu" data-nav-menu hidden>
        <a href="${solutionsLink}" ${pageCurrent("solutions.html")}>${labels.solutions}</a>
        <a href="${raisedFloorsLink}" target="_blank" rel="noopener noreferrer">${labels.raisedFloors}</a>
        ${marineFloorItem}
      </div>
    </div>

    <div class="flooring-dropdown" data-nav-dropdown="carpets">
      <button
        type="button"
        class="flooring-trigger"
        id="carpets-desktop-trigger"
        data-nav-trigger
        aria-expanded="false"
        aria-controls="carpets-desktop-menu"
        ${carpetsCurrent}
      >
        CARPETS
        <span class="flooring-chevron" aria-hidden="true"></span>
      </button>

      <div class="flooring-menu" id="carpets-desktop-menu" data-nav-menu hidden>
        <a href="${wallToWallCarpetLink}" ${pageCurrent("wall-to-wall-carpet.html")}>WALL TO WALL CARPET</a>
        <a href="${carpetTilesLink}" ${pageCurrent("carpet-tiles.html")}>CARPET TILES</a>
      </div>
    </div>

    <a href="${designersLink}">
      ${labels.designers}
    </a>

    <a href="${podsLink}">
      ${labels.pods}
    </a>

    <a href="${floorVisualizerLink}">
      ${labels.visualizer}
    </a>

    <a href="${articlesLink}" ${articlesCurrent}>
      ${labels.articles}
    </a>

  </nav>


  <div class="header-actions">

    <a
      class="text-link"
      href="${contactLink}"
    >
      ${labels.contact}
    </a>


    <!-- LANGUAGE SWITCHER -->

    <details class="language-switcher">

      <summary
        class="language-current"
        aria-label="${labels.changeLanguage}"
      >

        <img
          class="language-flag-img"
          src="${currentLanguageData.flag}"
          alt=""
          aria-hidden="true"
        >

        <span class="language-code">
          ${currentLanguageData.code}
        </span>

        <span
          class="language-chevron"
          aria-hidden="true"
        ></span>

      </summary>


      <div class="language-menu">

        <a
          href="${greekLanguageLink}" data-language="el"
          lang="el"
          ${currentLanguage === "el" ? 'aria-current="true"' : ""}
        >
          <img
            class="language-flag-img"
            src="/images/flag-gr.svg"
            alt=""
            aria-hidden="true"
          >

          <span>Ελληνικά</span>
        </a>


        <a
          href="${englishLanguageLink}" data-language="en"
          lang="en"
          ${currentLanguage === "en" ? 'aria-current="true"' : ""}
        >
          <img
            class="language-flag-img"
            src="/images/flag-gb.svg"
            alt=""
            aria-hidden="true"
          >

          <span>English</span>
        </a>


        <a
          href="${portugueseLanguageLink}" data-language="pt"
          lang="pt-PT"
          ${currentLanguage === "pt" ? 'aria-current="true"' : ""}
        >
          <img
            class="language-flag-img"
            src="/images/flag-pt.svg"
            alt=""
            aria-hidden="true"
          >

          <span>Português</span>
        </a>

      </div>

    </details>


    <button
      class="menu-button"
      type="button"
      aria-expanded="false"
      aria-controls="mobile-menu"
      data-menu-button
    >
      <span></span>
      <span></span>

      <span class="sr-only">
        ${labels.openMenu}
      </span>
    </button>

  </div>

</header>


<aside
  class="mobile-menu"
  id="mobile-menu"
  aria-hidden="true"
  data-mobile-menu
>

  <div class="mobile-menu-inner">

    <p class="eyebrow">
      ${labels.menu}
    </p>

    <nav aria-label="${labels.mobileNavigation}">

      <a href="${aboutLink}">
        ${labels.company}
      </a>

      <details class="mobile-flooring-dropdown" data-mobile-dropdown="flooring">
        <summary aria-expanded="false" aria-controls="flooring-mobile-menu" ${flooringCurrent}>
          ${labels.solutions}
          <span class="flooring-chevron" aria-hidden="true"></span>
        </summary>
        <div class="mobile-flooring-menu" id="flooring-mobile-menu">
          <a href="${solutionsLink}" ${pageCurrent("solutions.html")}>${labels.solutions}</a>
          <a href="${raisedFloorsLink}" target="_blank" rel="noopener noreferrer">${labels.raisedFloors}</a>
          ${marineFloorItem}
        </div>
      </details>

      <details class="mobile-flooring-dropdown" data-mobile-dropdown="carpets">
        <summary aria-expanded="false" aria-controls="carpets-mobile-menu" ${carpetsCurrent}>
          CARPETS
          <span class="flooring-chevron" aria-hidden="true"></span>
        </summary>
        <div class="mobile-flooring-menu" id="carpets-mobile-menu">
          <a href="${wallToWallCarpetLink}" ${pageCurrent("wall-to-wall-carpet.html")}>WALL TO WALL CARPET</a>
          <a href="${carpetTilesLink}" ${pageCurrent("carpet-tiles.html")}>CARPET TILES</a>
        </div>
      </details>

      <a href="${designersLink}">
        ${labels.designers}
      </a>

      <a href="${podsLink}">
        ${labels.pods}
      </a>

      <a href="${floorVisualizerLink}">
        ${labels.visualizer}
      </a>

      <a href="${articlesLink}" ${articlesCurrent}>
        ${labels.articles}
      </a>

      <a href="${contactLink}">
        ${labels.contact}
      </a>

    </nav>

  </div>

</aside>
  `;
  }

  function footer(currentLanguage) {
  const languageRoot =
    currentLanguage === "en"
      ? "/en/"
      : currentLanguage === "pt"
        ? "/pt/"
        : "/";

  const translations = {
    el: {
      home: "Materia Hub - Αρχική",

      navigation: "Πλοήγηση",
      company: "Η εταιρεία",
      solutions: "Λύσεις",
      projects: "Έργα",
      articles: "Άρθρα",

      support: "Υποστήριξη",
      specifications: "Προδιαγραφές",
      samples: "Δείγματα",
      valueEngineering: "Value engineering",

      contact: "Επικοινωνία",
      country: "Ελλάδα",

      websiteBy: "Created by",

      privacy: "Πολιτική Απορρήτου",
      terms: "Όροι Χρήσης",
      cookies: "Cookies",
      cookieSettings: "Ρυθμίσεις cookies",
      backToTop: "Επιστροφή στην κορυφή ↑",

      legal:
        "Materia Hub S.A. • Αρ. Γ.Ε.ΜΗ.: 197351701000 • Έδρα: Αθήνα, Ελλάδα"
    },

    en: {
      home: "Materia Hub - Home",

      navigation: "Navigation",
      company: "Company",
      solutions: "Solutions",
      projects: "Projects",
      articles: "Articles",

      support: "Support",
      specifications: "Specifications",
      samples: "Samples",
      valueEngineering: "Value engineering",

      contact: "Contact",
      country: "Greece",

      websiteBy: "Created by",

      privacy: "Privacy Policy",
      terms: "Terms of Use",
      cookies: "Cookies",
      cookieSettings: "Cookie settings",
      backToTop: "Back to top ↑",

      legal:
        "Materia Hub S.A. • G.E.MI. No.: 197351701000 • Registered office: Athens, Greece"
    },

    pt: {
      home: "Materia Hub - Início",

      navigation: "Navegação",
      company: "Empresa",
      solutions: "Soluções",
      projects: "Projetos",
      articles: "Artigos",

      support: "Apoio",
      specifications: "Especificações",
      samples: "Amostras",
      valueEngineering: "Engenharia de valor",

      contact: "Contacto",
      country: "Grécia",

      websiteBy: "Created by",

      privacy: "Política de Privacidade",
      terms: "Termos de Utilização",
      cookies: "Cookies",
      cookieSettings: "Definições de cookies",
      backToTop: "Voltar ao topo ↑",

      legal:
        "Materia Hub S.A. • N.º G.E.MI.: 197351701000 • Sede: Athens, Grécia"
    }
  };

  const t = translations[currentLanguage];

  const privacyLink =
    `${languageRoot}privacy-policy.html`;

  const termsLink =
    `${languageRoot}terms-of-use.html`;

  const cookieLink =
    `${languageRoot}cookie-policy.html`;

  const articlesLink =
    currentLanguage === "el" ? "/articles/" : `/articles/${currentLanguage}/`;


    return `
    <footer class="site-footer">

      <div class="container footer-top">

        <a
          class="brand footer-brand"
          href="${languageRoot}#top"
          aria-label="${t.home}"
        >
          <img
            class="brand-logo footer-logo"
            src="/images/materia-hub-footer-logo.png"
            alt="Materia Hub"
          >
        </a>


        <div class="footer-columns">

          <div>
            <h3>${t.navigation}</h3>

            <a href="${languageRoot}#about">
              ${t.company}
            </a>

            <a href="${languageRoot}#solutions">
              ${t.solutions}
            </a>

            <a href="${languageRoot}#project">
              ${t.projects}
            </a>

            <a href="${articlesLink}">
              ${t.articles}
            </a>
          </div>


          <div>
            <h3>${t.support}</h3>

            <a href="${languageRoot}#support">
              ${t.specifications}
            </a>

            <a href="${languageRoot}#support">
              ${t.samples}
            </a>

            <a href="${languageRoot}#support">
              ${t.valueEngineering}
            </a>
          </div>


          <div>
            <h3>${t.contact}</h3>

            <a href="tel:+302106232650">
              210 6232650
            </a>

            <a href="mailto:info@materiahub.gr">
              info@materiahub.gr
            </a>

            <p>${t.country}</p>
          </div>

        </div>

      </div>


      <div class="container footer-bottom">

        <div class="footer-bottom-left">

          <span>
            © <span data-year>${new Date().getFullYear()}</span> Materia Hub
          </span>

          <span class="footer-credit" lang="en" style="display: block; margin-top: 6px;">
            ${t.websiteBy} <a href="mailto:panoskopi@yahoo.gr">Panagiotis Kopitsas</a>
          </span>

        </div>


        <div class="footer-bottom-right">

          <a href="${privacyLink}">
            ${t.privacy}
          </a>

          <a href="${termsLink}">
            ${t.terms}
          </a>

          <a href="${cookieLink}">${t.cookies}</a>

          <a href="#" data-cookie-settings>${t.cookieSettings}</a>

          <a href="#top">
            ${t.backToTop}
          </a>

        </div>

      </div>


      <div class="container footer-legal">

        <p>
          ${t.legal}
        </p>

      </div>

    </footer>
  `;
  }
  globalThis.MateriaUI = Object.freeze({ header, footer });
})();