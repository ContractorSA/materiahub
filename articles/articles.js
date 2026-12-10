/* Small progressive enhancements for the statically rendered Materia Journal. */
(() => {
  'use strict';

  const LANGUAGES = ['el', 'en', 'pt'];
  const STORAGE_KEY = 'materia_language';
  const normalize = value => String(value || '').toLowerCase().split('-')[0];
  const declaredLocale = normalize(document.documentElement.dataset.siteLocale || document.documentElement.lang);
  const pathLocale = /^\/articles\/(en|pt)(?:\/|$)/.exec(location.pathname)?.[1] || 'el';
  const locale = LANGUAGES.includes(declaredLocale) ? declaredLocale : pathLocale;
  const homePages = new Set([
    'index.html', 'solutions.html', 'designers.html', 'pods.html',
    'floorvisualizer.html', 'privacy-policy.html', 'terms-of-use.html',
    'cookie-policy.html', 'thank-you.html'
  ]);

  document.documentElement.classList.add('journal-document');
  document.documentElement.dataset.currentLanguage = locale;

  function articleRoot(language) {
    return language === 'el' ? '/articles/' : `/articles/${language}/`;
  }

  function languageRoot(language = locale) {
    const next = normalize(language);
    const valid = LANGUAGES.includes(next) ? next : locale;
    return valid === 'el' ? '/' : `/${valid}/`;
  }

  const routes = {};
  try {
    const parsed = JSON.parse(document.getElementById('materia-article-routes')?.textContent || '{}');
    for (const language of LANGUAGES) {
      const route = parsed?.[language];
      if (typeof route === 'string' && /^\/articles\/[^?#"'<>\\\s]*$/.test(route)) {
        routes[language] = route;
      }
    }
  } catch (_) {
    // The existing native language links still work if the map is unavailable.
  }
  Object.freeze(routes);

  function remember(language) {
    try { localStorage.setItem(STORAGE_KEY, language); } catch (_) { /* Navigation does not depend on storage. */ }
  }

  // Arriving at a translated article is an explicit language choice. Keep the
  // preference aligned so the shared homepage runtime follows its native links.
  remember(locale);

  function localizedHref(raw, language = locale) {
    const next = normalize(language);
    if (!raw || !LANGUAGES.includes(next) || raw.startsWith('#')) return raw;
    let url;
    try { url = new URL(raw, location.href); } catch (_) { return raw; }
    if (!['http:', 'https:'].includes(url.protocol)) return raw;
    if (url.origin !== location.origin && !/^https?:\/\/(?:www\.)?materiahub\.gr$/.test(url.origin)) return raw;
    if (/^\/articles(?:\/(?:en|pt))?(?:\/(?:index\.html?)?)?$/.test(url.pathname)) {
      return articleRoot(next) + url.search + url.hash;
    }
    const clean = url.pathname.replace(/^\/(?:en|pt)(?=\/|$)/, '') || '/';
    if (!/^\/(?:[^/]+\.html)?$/.test(clean)) return raw;
    const file = clean === '/' ? 'index.html' : clean.slice(1);
    if (!homePages.has(file)) return raw;
    return languageRoot(next) + (file === 'index.html' ? '' : file) + url.search + url.hash;
  }

  function setLanguage(language, options = {}) {
    const next = normalize(language);
    if (!LANGUAGES.includes(next)) return false;
    if (options.persist !== false) remember(next);
    const target = (routes[next] || articleRoot(next)) + location.search + location.hash;
    if (target !== location.pathname + location.search + location.hash) location.assign(target);
    return true;
  }

  // The actual document locale is authoritative. A previous stored preference
  // must never turn a translated static page into a mixed-language document.
  window.MateriaI18n = Object.freeze({
    getLanguage: () => locale,
    languageRoot,
    localizedHref,
    localizeLinks() {},
    setLanguage
  });

  function rememberNativeLanguage(event) {
    if (event.defaultPrevented) return;
    const link = event.target.closest?.('a[data-language]');
    const language = normalize(link?.dataset.language);
    if (link && LANGUAGES.includes(language)) remember(language);
    // Intentionally no preventDefault: normal, modified and new-tab clicks
    // all retain the browser's native behaviour and the authored route.
  }
  document.addEventListener('click', rememberNativeLanguage);
  document.addEventListener('auxclick', event => {
    if (event.button === 1) rememberNativeLanguage(event);
  });

  const main = document.querySelector('.journal-page #main');
  if (main && !main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');

  const controls = document.querySelector('.journal-filters');
  const cards = [...document.querySelectorAll('[data-article-card]')];
  const status = document.querySelector('[data-filter-status]');
  if (controls && cards.length) {
    const buttons = [...controls.querySelectorAll('button[data-category]')];
    if (buttons.length) {
      if (status) {
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        status.setAttribute('aria-atomic', 'true');
      }
      function filter(category) {
        let visible = 0;
        cards.forEach(card => {
          const matches = category === 'all' || (card.dataset.category || '').split(/[\s,]+/).includes(category);
          card.hidden = !matches;
          if (matches) visible += 1;
        });
        buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
        if (status) {
          const label = (visible === 1 ? status.dataset.singular : status.dataset.plural) || '';
          status.textContent = label.includes('{count}')
            ? label.replace(/\{count\}/g, String(visible))
            : `${visible}${label ? ' ' + label : ''}`;
        }
      }
      buttons.forEach(button => { button.type = 'button'; });
      controls.addEventListener('click', event => {
        const button = event.target.closest?.('button[data-category]');
        if (button && controls.contains(button)) filter(button.dataset.category);
      });
      filter(buttons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.category || 'all');
      controls.hidden = false;
    }
  }

  const copyButton = document.querySelector('[data-copy-link]');
  const copyStatus = document.querySelector('[data-copy-status]');
  if (copyButton && copyStatus) {
    copyButton.type = 'button';
    copyStatus.setAttribute('role', 'status');
    copyStatus.setAttribute('aria-live', 'polite');
    copyStatus.setAttribute('aria-atomic', 'true');
    copyButton.addEventListener('click', async () => {
      const canonical = document.querySelector('link[rel="canonical"]')?.href;
      const shareUrl = canonical || location.href.split('#')[0];
      copyButton.disabled = true;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(shareUrl);
        copyStatus.textContent = copyButton.dataset.copiedLabel || shareUrl;
      } catch (_) {
        // A selectable URL is a safe, useful fallback without asking for access.
        copyStatus.textContent = shareUrl;
      } finally {
        copyButton.disabled = false;
      }
    });
    copyButton.hidden = false;
  }

  const prose = document.querySelector('.journal-prose');
  const progress = document.querySelector('[data-reading-progress]');
  const tocLinks = [...document.querySelectorAll('.article-toc a[href^="#"]')];
  const sections = tocLinks.map(link => ({ link, heading: document.getElementById(link.hash.slice(1)) })).filter(item => item.heading);
  let scheduled = false;
  let activeSection;
  let lastHeaderBottom;

  function updateReading() {
    scheduled = false;
    const header = document.querySelector('.journal-page [data-header]');
    const headerBottom = Math.max(0, Math.round(header?.getBoundingClientRect().bottom || (innerWidth <= 700 ? 105 : 125)));
    if (headerBottom !== lastHeaderBottom) {
      document.body.style.setProperty('--journal-header-bottom', `${headerBottom}px`);
      lastHeaderBottom = headerBottom;
    }
    if (prose && progress) {
      const rect = prose.getBoundingClientRect();
      const readingHeight = rect.height - Math.max(1, innerHeight - headerBottom - 24);
      const fraction = readingHeight > 0
        ? (headerBottom + 24 - rect.top) / readingHeight
        : (rect.top <= headerBottom + 24 ? 1 : 0);
      progress.style.transform = `scaleX(${Math.max(0, Math.min(1, fraction))})`;
    }
    if (sections.length) {
      let current = null;
      for (const section of sections) {
        if (section.heading.getBoundingClientRect().top <= headerBottom + 40) current = section;
      }
      if (current !== activeSection) {
        sections.forEach(section => {
          if (section === current) section.link.setAttribute('aria-current', 'location');
          else section.link.removeAttribute('aria-current');
        });
        activeSection = current;
      }
    }
  }

  function scheduleReading() {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(updateReading);
    }
  }

  if (prose || progress) {
    window.addEventListener('scroll', scheduleReading, { passive: true });
    window.addEventListener('resize', scheduleReading, { passive: true });
    window.addEventListener('load', scheduleReading, { once: true });
    document.addEventListener('transitionend', event => {
      if (event.target.matches?.('[data-header]')) scheduleReading();
    });
    if ('ResizeObserver' in window && prose) new ResizeObserver(scheduleReading).observe(prose);
    scheduleReading();
  }

  document.querySelectorAll('.journal-table-wrap').forEach(wrapper => {
    wrapper.setAttribute('tabindex', '0');
  });
})();
