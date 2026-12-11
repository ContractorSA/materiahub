/* Shared header behavior; markup is also rendered by the static build. */
(() => {
  'use strict';
  const container = document.getElementById('site-header');
  if (!container || !window.MateriaUI) return;

  const getLanguage = () => {
    const runtimeLanguage = window.MateriaI18n?.getLanguage();
    if (['el', 'en', 'pt'].includes(runtimeLanguage)) return runtimeLanguage;
    const pathLanguage = /^\/(?:articles\/)?(en|pt)(?:\/|$)/.exec(location.pathname)?.[1];
    const pageLanguage = (document.documentElement.dataset.currentLanguage ||
      document.documentElement.dataset.siteLocale || document.documentElement.lang || '').replace(/^pt-PT$/, 'pt');
    return pathLanguage || (['el', 'en', 'pt'].includes(pageLanguage) ? pageLanguage : 'el');
  };

  function readArticleRoutes() {
    const script = document.getElementById('materia-article-routes');
    if (!script) return undefined;
    try {
      const routes = JSON.parse(script.textContent);
      return routes && typeof routes === 'object' && !Array.isArray(routes) ? routes : undefined;
    } catch (_) {
      return undefined;
    }
  }

  const articleRoutes = readArticleRoutes();

  function updateScroll() {
    const scrolled = window.scrollY > 35;
    container.querySelector('[data-header]')?.classList.toggle('is-scrolled', scrolled);
    container.querySelector('[data-topbar]')?.classList.toggle('is-scrolled', scrolled);
  }

  function toggleMobile(force) {
    const menu = container.querySelector('[data-mobile-menu]');
    const button = container.querySelector('[data-menu-button]');
    if (!menu || !button) return;
    const open = force ?? !menu.classList.contains('is-open');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    button.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
    if (open) closeDesktopDropdowns();
    else container.querySelectorAll('[data-mobile-dropdown]').forEach(details => {
      details.open = false;
      syncMobileDisclosure(details);
    });
  }

  function setDropdownOpen(dropdown, open) {
    const trigger = dropdown.querySelector('[data-nav-trigger]');
    const menu = dropdown.querySelector('[data-nav-menu]');
    trigger?.setAttribute('aria-expanded', String(open));
    if (menu) menu.hidden = !open;
  }

  function closeDesktopDropdowns() {
    container.querySelectorAll('[data-nav-dropdown]').forEach(dropdown => setDropdownOpen(dropdown, false));
  }

  function syncMobileDisclosure(details) {
    details.querySelector('summary')?.setAttribute('aria-expanded', String(details.open));
  }

  function wireDesktopDropdown(dropdown) {
    const trigger = dropdown.querySelector('[data-nav-trigger]');
    const menu = dropdown.querySelector('[data-nav-menu]');
    if (!trigger || !menu) return;
    let pointerType = '';

    dropdown.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') setDropdownOpen(dropdown, true);
    });
    dropdown.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !menu.contains(document.activeElement)) setDropdownOpen(dropdown, false);
    });
    trigger.addEventListener('pointerdown', event => {
      pointerType = event.pointerType;
    });
    trigger.addEventListener('click', event => {
      const inputType = event.pointerType || pointerType;
      const mouseClick = event.detail > 0 && (inputType === 'mouse' ||
        (!inputType && window.matchMedia('(hover: hover)').matches));
      // Hover already opens a mouse menu. Its first click must keep it open;
      // touch and keyboard activation toggle the disclosure instead.
      setDropdownOpen(dropdown, mouseClick || menu.hidden);
      pointerType = '';
    });
    dropdown.addEventListener('keydown', event => {
      const links = [...menu.querySelectorAll('a[href]')];
      if (!links.length) return;
      if (event.target === trigger && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        setDropdownOpen(dropdown, true);
        links[event.key === 'ArrowDown' ? 0 : links.length - 1].focus();
      } else if (!menu.hidden && menu.contains(event.target) &&
          ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const index = links.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? links.length - 1 :
          (index + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links[next].focus();
      }
    });
    dropdown.addEventListener('focusout', event => {
      if (!dropdown.contains(event.relatedTarget)) setDropdownOpen(dropdown, false);
    });
  }

  function render() {
    const mobileOpen = container.querySelector('[data-mobile-menu]')?.classList.contains('is-open') || false;
    const openMobileDropdowns = new Set([...container.querySelectorAll('[data-mobile-dropdown][open]')]
      .map(details => details.dataset.mobileDropdown));
    container.innerHTML = window.MateriaUI.header(getLanguage(), location.pathname, location.search, location.hash, articleRoutes);
    window.MateriaI18n?.localizeLinks(container);
    toggleMobile(mobileOpen);
    updateScroll();

    container.querySelectorAll('[data-nav-dropdown]').forEach(wireDesktopDropdown);
    container.querySelectorAll('[data-mobile-dropdown]').forEach(details => {
      details.open = mobileOpen && openMobileDropdowns.has(details.dataset.mobileDropdown);
      syncMobileDisclosure(details);
      details.addEventListener('toggle', () => syncMobileDisclosure(details));
      details.querySelector('summary')?.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          details.open = true;
          syncMobileDisclosure(details);
          details.querySelector('a[href]')?.focus();
        }
      });
    });
  }

  // Delegated once: replacing translated header markup adds no document listeners.
  container.addEventListener('click', event => {
    if (event.target.closest('[data-menu-button]')) toggleMobile();
    if (event.target.closest('[data-mobile-menu] a[href]')) toggleMobile(false);
  });
  document.addEventListener('pointerdown', event => {
    container.querySelectorAll('[data-nav-dropdown]').forEach(dropdown => {
      if (!dropdown.contains(event.target)) setDropdownOpen(dropdown, false);
    });
    const languages = container.querySelector('.language-switcher');
    if (languages && !languages.contains(event.target)) languages.removeAttribute('open');
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    container.querySelectorAll('[data-nav-dropdown]').forEach(dropdown => {
      const menu = dropdown.querySelector('[data-nav-menu]');
      if (!menu || menu.hidden) return;
      if (dropdown.contains(document.activeElement)) dropdown.querySelector('[data-nav-trigger]')?.focus();
      setDropdownOpen(dropdown, false);
    });
    const languages = container.querySelector('.language-switcher');
    if (languages?.open) {
      languages.removeAttribute('open');
      languages.querySelector('summary')?.focus();
    }
    if (container.querySelector('[data-mobile-menu]')?.classList.contains('is-open')) {
      toggleMobile(false);
      container.querySelector('[data-menu-button]')?.focus();
    }
  });
  document.addEventListener('materia:languagechange', render);
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', () => {
    if (!window.matchMedia('(max-width: 1200px)').matches) toggleMobile(false);
    else closeDesktopDropdowns();
  }, { passive: true });
  render();
})();
