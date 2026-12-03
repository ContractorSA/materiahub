/* Footer translation and one-time chatbot loading. */
(() => {
  'use strict';
  const container = document.getElementById('site-footer');
  if (container && window.MateriaUI) {
    const render = () => {
      const lang = window.MateriaI18n?.getLanguage() ||
        (/^\/(en|pt)(?:\/|$)/.exec(location.pathname)?.[1] || 'el');
      container.innerHTML = window.MateriaUI.footer(lang);
      window.MateriaI18n?.localizeLinks(container);
    };
    render();
    document.addEventListener('materia:languagechange', render);
  }

  if (!container || document.getElementById('mh-chatbot-script')) return;
  if (!document.getElementById('mh-chatbot-css')) {
    const css = document.createElement('link');
    css.id = 'mh-chatbot-css';
    css.rel = 'stylesheet';
    css.href = '/chatbot.css?v=mh-i18n-20261203';
    document.head.appendChild(css);
  }
  // Product information and all three language dictionaries are already bundled
  // in chatbot.js. No requests to the old, absent chatbot-data*.js files.
  const script = document.createElement('script');
  script.id = 'mh-chatbot-script';
  script.src = '/chatbot.js?v=mh-i18n-20261203';
  script.defer = true;
  script.onerror = () => console.warn('Materia Hub chatbot could not be loaded.');
  document.body.appendChild(script);
})();
