/* The recommendation belongs only to the Arch Materia page. */
(() => {
  'use strict';
  const dialog = document.getElementById('arch-pick');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const switchView = dialog.querySelector('.arch-pick__switch');
  const [detail, room] = dialog.querySelectorAll('.arch-pick__photos img');
  const [showRoom, showDetail] = switchView.querySelectorAll('span');

  switchView.addEventListener('click', () => {
    const roomVisible = room.getAttribute('aria-hidden') === 'true';
    detail.setAttribute('aria-hidden', String(roomVisible));
    room.setAttribute('aria-hidden', String(!roomVisible));
    showRoom.hidden = roomVisible;
    showDetail.hidden = !roomVisible;
  });

  // Escape and keyboard focus are handled by the native modal dialog.
  dialog.querySelector('.arch-pick__close').addEventListener('click', () => dialog.close());
  dialog.querySelector('.arch-pick__link').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  // Allow five seconds of unobstructed browsing before showing the product once.
  const blockers = [
    '.page-loader:not(.is-hidden)', '.mh-cookie-banner', '.mh-chatbot.is-open',
    'body.menu-open', '.language-switcher[open]', '[data-nav-trigger][aria-expanded="true"]',
    'dialog[open]'
  ].join(',');
  let timer;
  function schedule() {
    if (document.hidden || document.querySelector(blockers)) {
      clearTimeout(timer);
      timer = null;
    } else if (!timer) {
      timer = setTimeout(() => {
        observer.disconnect();
        document.removeEventListener('visibilitychange', schedule);
        dialog.showModal();
      }, 5000);
    }
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['class', 'open', 'aria-expanded']
  });
  document.addEventListener('visibilitychange', schedule);
  schedule();
})();
