const $=(s,scope=document)=>scope.querySelector(s);const $$=(s,scope=document)=>[...scope.querySelectorAll(s)];
$$('[data-image]').forEach(el => {
  const src = el.dataset.image;

  if (src) {
    el.style.backgroundImage = `url("${src}")`;
  }
});

window.addEventListener('load',()=>setTimeout(()=>$('.page-loader')?.classList.add('is-hidden'),220));


/* Header, mobile navigation and scroll state are managed by header.js. */

const revealObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    });
  },
  {
    threshold: 0.20,
    rootMargin: '0px 0px -100px'
  }
);

$$(
  '.reveal, .reveal-from-right, .reveal-from-left, .reveal-from-bottom'
).forEach(element => {
  revealObserver.observe(element);
});

/* ========================================
   SCROLL IMAGE ZOOM
======================================== */

const scrollZoomImages = $$('[data-image]');

const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

const zoomStates = scrollZoomImages.map(element => ({
  element,
  currentScale: 1,
  targetScale: 1,
  currentY: 0,
  targetY: 0
}));

let zoomAnimationFrame = null;

function calculateImageZoom() {
  const viewportHeight = window.innerHeight;
  const viewportCenter = viewportHeight / 2;

  zoomStates.forEach(state => {
    const rect = state.element.getBoundingClientRect();
    const imageCenter = rect.top + rect.height / 2;

    /*
     * 0 όταν η εικόνα είναι μακριά από το κέντρο.
     * 1 όταν το κέντρο της εικόνας συμπίπτει με
     * το κέντρο της οθόνης.
     */
    const distanceFromCenter = Math.abs(imageCenter - viewportCenter);
    const activeDistance = viewportHeight * 0.75;

    const proximity = Math.max(
      0,
      1 - distanceFromCenter / activeDistance
    );

    /*
     * Smooth easing.
     */
    const easedProximity =
      proximity * proximity * (3 - 2 * proximity);

    /*
     * Μέγιστο zoom: 10%.
     * Άλλαξε το 0.10 σε 0.06 για πιο διακριτικό zoom
     * ή σε 0.15 για πιο έντονο.
     */
    state.targetScale = 1 + easedProximity * 0.10;

    /*
     * Κρατάμε και ένα πολύ διακριτικό parallax μόνο
     * στα στοιχεία που έχουν data-parallax.
     */
    if (state.element.hasAttribute('data-parallax')) {
      const normalizedPosition =
        (imageCenter - viewportCenter) / viewportHeight;

      state.targetY = normalizedPosition * -28;
    } else {
      state.targetY = 0;
    }
  });

  startZoomAnimation();
}

function startZoomAnimation() {
  if (zoomAnimationFrame !== null) return;

  function animate() {
    let animationIsActive = false;

    zoomStates.forEach(state => {
      /*
       * Lerp για ομαλή κίνηση.
       * Μικρότερη τιμή = πιο αργό/κινηματογραφικό.
       */
      state.currentScale +=
        (state.targetScale - state.currentScale) * 0.09;

      state.currentY +=
        (state.targetY - state.currentY) * 0.09;

      if (
        Math.abs(state.targetScale - state.currentScale) > 0.0001 ||
        Math.abs(state.targetY - state.currentY) > 0.01
      ) {
        animationIsActive = true;
      }

      /*
       * Χρησιμοποιούμε τις ανεξάρτητες CSS ιδιότητες
       * scale και translate, ώστε να μη χαλάσουν τα
       * transforms των reveal animations.
       */
      state.element.style.scale = state.currentScale.toFixed(4);
      state.element.style.translate =
        `0 ${state.currentY.toFixed(2)}px`;
    });

    if (animationIsActive) {
      zoomAnimationFrame = requestAnimationFrame(animate);
    } else {
      zoomAnimationFrame = null;
    }
  }

  zoomAnimationFrame = requestAnimationFrame(animate);
}

if (!prefersReducedMotion) {
  window.addEventListener('scroll', calculateImageZoom, {
    passive: true
  });

  window.addEventListener('resize', calculateImageZoom);

  calculateImageZoom();
}

$$('[data-accordion] .accordion-item button').forEach(button=>button.addEventListener('click',()=>{const item=button.closest('.accordion-item'),accordion=button.closest('[data-accordion]');$$('.accordion-item',accordion).forEach(other=>{const shouldOpen=other===item?!other.classList.contains('is-open'):false;other.classList.toggle('is-open',shouldOpen);$('button',other).setAttribute('aria-expanded',String(shouldOpen))})}));

const countObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      const element = entry.target;
      const target = Number(element.dataset.count);
      const suffix = element.dataset.suffix || '';
      const duration = 1400;
      const startTime = performance.now();

      function updateCount(currentTime) {
        const progress = Math.min(
          (currentTime - startTime) / duration,
          1
        );

        const easedProgress = 1 - Math.pow(1 - progress, 3);
        const currentValue = Math.floor(target * easedProgress);

        element.textContent =
          currentValue.toLocaleString(document.documentElement.lang) + suffix;

        if (progress < 1) {
          requestAnimationFrame(updateCount);
        } else {
          element.textContent =
            target.toLocaleString(document.documentElement.lang) + suffix;
        }
      }

      requestAnimationFrame(updateCount);
      countObserver.unobserve(element);
    });
  },
  {
    threshold: 0.7
  }
);

$$('[data-count]').forEach(element => {
  countObserver.observe(element);
});


const yearElement = $('[data-year]');

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

/* Tapibel collection search. Product links remain ordinary static anchors. */
$$('[data-tapibel-catalog]').forEach(catalog => {
  const search = $('[data-tapibel-search]', catalog);
  const count = $('[data-tapibel-count]', catalog);
  const empty = $('[data-tapibel-empty]', catalog);
  const cards = $$('[data-tapibel-product]', catalog);
  if (!search || !count || !empty) return;

  const normalize = value => String(value).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const names = new Map(cards.map(card => [card, normalize(card.dataset.productName)]));

  function filterCollections() {
    const terms = normalize(search.value).split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const card of cards) {
      const matches = terms.every(term => names.get(card).includes(term));
      card.hidden = !matches;
      if (matches) visible++;
    }
    const translated = window.MateriaI18n?.t('catalog.count');
    const format = translated && translated !== 'catalog.count'
      ? translated : '{count} / {total}';
    count.textContent = format.replace('{count}', String(visible)).replace('{total}', String(cards.length));
    empty.hidden = visible !== 0;
  }

  search.addEventListener('input', filterCollections);
  search.addEventListener('search', filterCollections);
  document.addEventListener('materia:languagechange', filterCollections);
  filterCollections();
});



/* ========================================
   ABOUT BACKGROUND SCROLL ZOOM
======================================== */

const aboutSection = $('.about');

if (aboutSection && !prefersReducedMotion) {
  let currentAboutScale = 1;
  let targetAboutScale = 1;
  let aboutAnimationFrame = null;

  function calculateAboutZoom() {
    const rect = aboutSection.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportCenter = viewportHeight / 2;
    const sectionCenter = rect.top + rect.height / 2;

    const distanceFromCenter = Math.abs(
      sectionCenter - viewportCenter
    );

    /*
     * Όσο το section πλησιάζει το κέντρο της οθόνης,
     * η τιμή πλησιάζει το 1.
     */
    const activeDistance =
      viewportHeight / 2 + rect.height / 2;

    const proximity = Math.max(
      0,
      Math.min(1, 1 - distanceFromCenter / activeDistance)
    );

    /*
     * Ομαλό easing.
     */
    const easedProximity =
      proximity * proximity * (3 - 2 * proximity);

    /*
     * Από scale 1 μέχρι scale 1.12.
     * Άλλαξε το 0.12 για πιο έντονο ή διακριτικό zoom.
     */
    targetAboutScale = 1 + easedProximity * 0.12;

    startAboutZoomAnimation();
  }

  function startAboutZoomAnimation() {
    if (aboutAnimationFrame !== null) return;

    function animateAboutZoom() {
      currentAboutScale +=
        (targetAboutScale - currentAboutScale) * 0.08;

      aboutSection.style.setProperty(
        '--about-image-scale',
        currentAboutScale.toFixed(4)
      );

      if (
        Math.abs(targetAboutScale - currentAboutScale) >
        0.0001
      ) {
        aboutAnimationFrame =
          requestAnimationFrame(animateAboutZoom);
      } else {
        aboutAnimationFrame = null;
      }
    }

    aboutAnimationFrame =
      requestAnimationFrame(animateAboutZoom);
  }

  window.addEventListener('scroll', calculateAboutZoom, {
    passive: true
  });

  window.addEventListener('resize', calculateAboutZoom);

  calculateAboutZoom();
}



/* Cookie preferences are managed exclusively by cookies.js. */

document.addEventListener('DOMContentLoaded', () => {
  const typingText = document.getElementById('hero-typing-text');

  if (!typingText) return;

  const phrases = [
    "architecture.",
    "architects.",
    "spaces.",
    "projects.",
    "design."
  ];

  let currentPhraseIndex = 0;
  let charIndex = 0;
  let isDeleting = false;

  function typeHeroText() {
    const currentPhrase = phrases[currentPhraseIndex];

    if (!isDeleting) {
      charIndex++;
      typingText.textContent = currentPhrase.substring(0, charIndex);

      // Μόλις γραφτεί όλη η λέξη
      if (charIndex === currentPhrase.length) {
        isDeleting = true;

        // Περιμένει πριν αρχίσει να σβήνει
        setTimeout(typeHeroText, 1200);
        return;
      }

    } else {
      charIndex--;
      typingText.textContent = currentPhrase.substring(0, charIndex);

      // Μόλις σβηστεί όλη η λέξη
      if (charIndex === 0) {
        isDeleting = false;

        // Πηγαίνει στην επόμενη λέξη
        currentPhraseIndex =
          (currentPhraseIndex + 1) % phrases.length;

        // Μικρή παύση πριν αρχίσει η επόμενη
        setTimeout(typeHeroText, 400);
        return;
      }
    }

    const speed = isDeleting ? 35 : 60;
    setTimeout(typeHeroText, speed);
  }

  typingText.textContent = '';

  setTimeout(typeHeroText, 800);
});

/* Homepage product categories and sample selectors. */
document.addEventListener('DOMContentLoaded', () => {
  const showcase = $('[data-offer-showcase]');
  if (!showcase) return;

  // One tab stop per selector. Arrow keys move between the available choices.
  function enableNavigation(buttons, select) {
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        let next;
        switch (event.key) {
          case 'ArrowDown':
          case 'ArrowRight': next = (index + 1) % buttons.length; break;
          case 'ArrowUp':
          case 'ArrowLeft': next = (index + buttons.length - 1) % buttons.length; break;
          case 'Home': next = 0; break;
          case 'End': next = buttons.length - 1; break;
          default: return;
        }
        event.preventDefault();
        select(next);
        buttons[next].focus();
      });
    });
  }

  function initSampler(sampler) {
    const stage = $('.mh-sampler__stage', sampler);
    const products = $$('.mh-sampler__product', stage);
    const samples = $('.mh-sampler__samples', sampler);
    const detail = $('.mh-sampler__detail', stage);
    const carpets = sampler.closest('[data-offer-panel="carpets"]');

    // Keep the original localized product links and reuse their photos for swatches.
    const buttons = products.map((product, index) => {
      const photo = $(carpets ? '.mh-sampler__alternate' : '.mh-sampler__photo', product);
      const name = $('.mh-sampler__name', product).textContent.trim();
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mh-sampler__sample';
      button.setAttribute('aria-controls', stage.id);
      product.setAttribute('aria-label', name);

      const swatch = document.createElement('span');
      swatch.className = 'mh-sampler__swatch';
      const thumbnail = new Image();
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      thumbnail.src = photo.getAttribute('src');
      swatch.append(thumbnail);
      button.append(swatch, name);
      samples.append(button);

      button.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') select(index);
      });
      button.addEventListener('focus', () => select(index));
      return button;
    });

    let selected = -1;
    function select(index) {
      if (index === selected) return;
      selected = index;
      stage.classList.remove('is-detail');
      buttons.forEach((button, i) => {
        const active = i === index;
        button.setAttribute('aria-pressed', String(active));
        button.tabIndex = active ? 0 : -1;
        products[i].classList.toggle('is-current', active);
        products[i].inert = !active;
      });
    }

    enableNavigation(buttons, select);
    detail.addEventListener('click', () => stage.classList.toggle('is-detail'));
    sampler.addEventListener('keydown', event => {
      if (event.key === 'Escape') stage.classList.remove('is-detail');
    });
    select(0);
    sampler.classList.add('is-ready');
    return () => {
      stage.classList.remove('is-detail');
      select(0);
    };
  }

  const tabs = $$('[data-offer-tab]', showcase);
  const panels = $$('[data-offer-panel]', showcase);
  const reset = new Map();
  panels.forEach(panel => {
    const sampler = $('[data-sampler]', panel);
    if (sampler) reset.set(panel, initSampler(sampler));
  });

  enableNavigation(tabs, index => {
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => {
      const active = panel.dataset.offerPanel === tabs[index].dataset.offerTab;
      if (!active && !panel.hidden) reset.get(panel)?.();
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
  });

  const mobile = window.matchMedia('(max-width: 700px)');
  const tablist = $('[role="tablist"]', showcase);
  function setOrientation() {
    tablist.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical');
  }
  setOrientation();
  mobile.addEventListener('change', setOrientation);
});
