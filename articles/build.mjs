/* Editorial section. Content, assets and templates live entirely in articles/.
   This module is called by the existing root build; it adds no npm dependency. */
import { readFile, writeFile, mkdir, cp, access } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { escapeAttribute, parseHTML, findAll } from '../tools/html.mjs';

const ORIGIN = 'https://materiahub.gr';
const LANGUAGES = ['el', 'en', 'pt'];
const HTML_LANG = { el: 'el', en: 'en', pt: 'pt-PT' };
const OG_LOCALE = { el: 'el_GR', en: 'en_GB', pt: 'pt_PT' };
const e = escapeAttribute;
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const rootURL = lang => lang === 'el' ? '/' : `/${lang}/`;
const indexURL = lang => lang === 'el' ? '/articles/' : `/articles/${lang}/`;
const articleURL = (article, lang) => `${indexURL(lang)}${article.slug}/`;
const arrow = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const COPY = {
  el: {
    name: 'Άρθρα', title: 'Άρθρα για δάπεδα & design — Materia Hub',
    description: 'Άρθρα για δάπεδα βινυλίου, PVC, ακουστική, ναυτιλιακές εφαρμογές και υφαντά δάπεδα. Οδηγοί επιλογής και ιδέες design από τη Materia Hub.',
    heading: 'Δάπεδα, υλικά<br>και ιδέες για τον χώρο.',
    intro: 'Οδηγοί επιλογής, σχεδιαστικές προσεγγίσεις και τεχνικές λεπτομέρειες. Η γνώση που χρειάζεστε για την επόμενη απόφαση του έργου σας.',
    journal: 'MATERIA JOURNAL', skip: 'Μετάβαση στα άρθρα', all: 'Όλα',
    categories: { guides: 'Επιλογή δαπέδου', acoustics: 'Ακουστική', design: 'Υλικά & design', applications: 'Εφαρμογές', marine: 'Ναυτιλία', hotels: 'Ξενοδοχεία' },
    singular: 'άρθρο', plural: 'άρθρα', topics: 'Ανακαλύψτε τη θεματική σας', read: 'Διαβάστε το άρθρο', minutes: 'λεπτά ανάγνωσης',
    home: 'Αρχική', breadcrumbs: 'Διαδρομή σελίδας', toc: 'Σε αυτό το άρθρο', author: 'Από τη Materia Hub',
    illustration: 'Εικονογράφηση Materia Journal', image: 'Αφαιρετική εικονογράφηση επιφανειών και υλικών',
    imageSource: 'Πηγή εικόνας', photography: 'Φωτογραφία',
    back: 'Όλα τα άρθρα', share: 'Αντιγραφή συνδέσμου', copied: 'Ο σύνδεσμος αντιγράφηκε', related: 'Συνεχίστε την ανάγνωση',
    contactKicker: 'ΑΠΟ ΤΗΝ ΙΔΕΑ ΣΤΟ ΕΡΓΟ', contactTitle: 'Το επόμενο βήμα<br>ξεκινά με τον χώρο σας.',
    contactText: 'Μοιραστείτε τη χρήση του χώρου, τα τετραγωνικά και τις απαιτήσεις σας. Ας συζητήσουμε τα υλικά που έχουν θέση στη μελέτη σας.',
    contactButton: 'Συζητήστε το έργο σας', published: 'Δημοσίευση', updated: 'Ενημέρωση',
  },
  en: {
    name: 'Articles', title: 'Flooring & design articles — Materia Hub',
    description: 'Explore vinyl and PVC flooring, acoustics, marine applications and woven flooring. Practical project guides and design ideas from Materia Hub.',
    heading: 'Flooring, materials<br>and ideas for your space.',
    intro: 'Selection guides, design perspectives and technical details. Knowledge to help you make the next decision for your project.',
    journal: 'MATERIA JOURNAL', skip: 'Skip to articles', all: 'All',
    categories: { guides: 'Choosing flooring', acoustics: 'Acoustics', design: 'Materials & design', applications: 'Applications', marine: 'Marine', hotels: 'Hotels' },
    singular: 'article', plural: 'articles', topics: 'Explore a topic', read: 'Read the article', minutes: 'min read',
    home: 'Home', breadcrumbs: 'Breadcrumb', toc: 'In this article', author: 'By Materia Hub',
    illustration: 'Materia Journal illustration', image: 'Abstract illustration of material surfaces and textures',
    imageSource: 'Image source', photography: 'Photo',
    back: 'All articles', share: 'Copy link', copied: 'Link copied', related: 'Continue reading',
    contactKicker: 'FROM IDEA TO PROJECT', contactTitle: 'Your next step<br>starts with your space.',
    contactText: 'Share the use of your space, its floor area and your requirements. Let’s discuss the materials that belong in your project.',
    contactButton: 'Discuss your project', published: 'Published', updated: 'Updated',
  },
  pt: {
    name: 'Artigos', title: 'Artigos sobre pavimentos e design — Materia Hub',
    description: 'Explore pavimentos vinílicos e PVC, acústica, aplicações marítimas e pavimentos tecidos. Guias de escolha e ideias de design da Materia Hub para o seu projeto.',
    heading: 'Pavimentos, materiais<br>e ideias para o seu espaço.',
    intro: 'Guias de escolha, perspetivas de design e pormenores técnicos. Conhecimento para apoiar a próxima decisão do seu projeto.',
    journal: 'MATERIA JOURNAL', skip: 'Ir para os artigos', all: 'Todos',
    categories: { guides: 'Escolher pavimentos', acoustics: 'Acústica', design: 'Materiais e design', applications: 'Aplicações', marine: 'Náutica', hotels: 'Hotéis' },
    singular: 'artigo', plural: 'artigos', topics: 'Explore um tema', read: 'Ler o artigo', minutes: 'min de leitura',
    home: 'Início', breadcrumbs: 'Percurso da página', toc: 'Neste artigo', author: 'Por Materia Hub',
    illustration: 'Ilustração Materia Journal', image: 'Ilustração abstrata de superfícies e texturas de materiais',
    imageSource: 'Fonte da imagem', photography: 'Fotografia',
    back: 'Todos os artigos', share: 'Copiar ligação', copied: 'Ligação copiada', related: 'Continue a leitura',
    contactKicker: 'DA IDEIA AO PROJETO', contactTitle: 'O próximo passo<br>começa no seu espaço.',
    contactText: 'Partilhe a utilização do espaço, a área e os requisitos do projeto. Vamos conversar sobre os materiais que fazem sentido para a sua proposta.',
    contactButton: 'Fale-nos do seu projeto', published: 'Publicado', updated: 'Atualizado',
  },
};

function safeHref(raw, language) {
  const parsed = new URL(raw, ORIGIN);
  if (!['https:', 'http:', 'mailto:', 'tel:'].includes(parsed.protocol)) throw new Error(`Unsupported article link: ${raw}`);
  if (parsed.origin === ORIGIN) {
    if (parsed.hash === '#contact') return `${rootURL(language)}#contact`;
    const page = parsed.pathname.replace(/^\/(?:en|pt)(?=\/|$)/, '');
    if (['/solutions.html', '/designers.html'].includes(page)) return rootURL(language) + page.slice(1) + parsed.search + parsed.hash;
    return parsed.pathname + parsed.search + parsed.hash;
  }
  return raw;
}

function inline(source, language) {
  const token = /\[([^\]]+)\]\(([^)]+)\)|\*\*(.+?)\*\*|\*([^*]+)\*/g;
  let html = '', position = 0;
  for (const match of source.matchAll(token)) {
    html += e(source.slice(position, match.index));
    if (match[1] !== undefined) {
      const href = safeHref(match[2], language);
      const external = /^https?:/.test(href) ? ' rel="noopener noreferrer" target="_blank"' : '';
      html += `<a href="${e(href)}"${external}>${e(match[1])}</a>`;
    } else if (match[3] !== undefined) html += `<strong>${inline(match[3], language)}</strong>`;
    else html += `<em>${inline(match[4], language)}</em>`;
    position = match.index + match[0].length;
  }
  return html + e(source.slice(position));
}

function markdown(source, language) {
  const lines = source.split(/\r?\n/);
  let i = 0, html = '', section = 0;
  const headings = [];
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const id = `section-${++section}`;
      if (level === 2) headings.push({ id, text: heading[2] });
      html += `<h${level} id="${id}">${inline(heading[2], language)}</h${level}>\n`;
      i++; continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
        if (!cells.every(cell => /^:?-+:?$/.test(cell))) rows.push(cells);
        i++;
      }
      if (rows.length < 2) throw new Error('Article table needs a header and data');
      html += '<div class="journal-table-wrap" tabindex="0"><table><thead><tr>';
      html += rows[0].map(cell => `<th scope="col">${inline(cell, language)}</th>`).join('');
      html += '</tr></thead><tbody>';
      html += rows.slice(1).map(row => '<tr>' + row.map(cell => `<td>${inline(cell, language)}</td>`).join('') + '</tr>').join('');
      html += '</tbody></table></div>\n';
      continue;
    }
    if (/^(?:-\s|\d+\.\s)/.test(line)) {
      const ordered = /^\d+\.\s/.test(line), tag = ordered ? 'ol' : 'ul';
      const pattern = ordered ? /^\d+\.\s/ : /^-\s/;
      html += `<${tag}>`;
      while (i < lines.length && pattern.test(lines[i].trim())) {
        html += `<li>${inline(lines[i].trim().replace(pattern, ''), language)}</li>`;
        i++;
      }
      html += `</${tag}>\n`; continue;
    }
    const paragraph = [line]; i++;
    while (i < lines.length && lines[i].trim() && !/^(?:#{2,3}\s|\||-\s|\d+\.\s)/.test(lines[i].trim())) paragraph.push(lines[i++].trim());
    html += `<p>${inline(paragraph.join(' '), language)}</p>\n`;
  }
  return { html, headings };
}

function wordCount(markdown) {
  return markdown.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#*|]/g, '').trim().split(/\s+/).length;
}

function webpDimensions(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') throw new Error('Expected an actual WebP image');
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const kind = bytes.toString('ascii', offset, offset + 4), size = bytes.readUInt32LE(offset + 4), data = offset + 8;
    if (data + size > bytes.length) throw new Error('Truncated WebP image');
    if (kind === 'VP8X' && size >= 10) return { width: 1 + bytes.readUIntLE(data + 4, 3), height: 1 + bytes.readUIntLE(data + 7, 3) };
    if (kind === 'VP8 ' && size >= 10) return { width: bytes.readUInt16LE(data + 6) & 0x3fff, height: bytes.readUInt16LE(data + 8) & 0x3fff };
    if (kind === 'VP8L' && size >= 5) { const bits = bytes.readUInt32LE(data + 1); return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }; }
    offset = data + size + (size % 2);
  }
  throw new Error('WebP dimensions could not be read');
}

function validateArticle(article, language, number) {
  if (article.number !== number) throw new Error(`Article ${language}/${number}: inconsistent number`);
  for (const key of ['title','slug','seo_title','meta_description','article_markdown']) if (typeof article[key] !== 'string' || !article[key].trim()) throw new Error(`Article ${language}/${number}: missing ${key}`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug)) throw new Error(`Invalid article slug ${article.slug}`);
  if (wordCount(article.article_markdown) < 500) throw new Error(`Article ${language}/${number}: incomplete body`);
  if (/^#\s/m.test(article.article_markdown)) throw new Error(`Article ${language}/${number}: the page supplies the only H1`);
  // General selection guidance may have no external source records.
  if (!Array.isArray(article.sources)) throw new Error(`Article ${language}/${number}: invalid source records`);
  for (const source of article.sources) {
    if (!source || typeof source.title !== 'string' || !source.title.trim() || typeof source.url !== 'string') throw new Error(`Article ${language}/${number}: invalid source record`);
    let url;
    try { url = new URL(source.url); } catch { throw new Error(`Article ${language}/${number}: invalid source URL`); }
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error(`Article ${language}/${number}: unsupported source URL`);
  }
  const imageSource = article.image_source;
  if (!imageSource || typeof imageSource.name !== 'string' || !imageSource.name.trim() || typeof imageSource.page_url !== 'string') throw new Error(`Article ${language}/${number}: missing image attribution`);
  let sourceURL;
  try { sourceURL = new URL(imageSource.page_url); } catch { throw new Error(`Article ${language}/${number}: invalid image source URL`); }
  if (!['https:', 'http:'].includes(sourceURL.protocol)) throw new Error(`Article ${language}/${number}: unsupported image source URL`);
  if (imageSource.credit !== undefined && typeof imageSource.credit !== 'string') throw new Error(`Article ${language}/${number}: invalid image credit`);
}

function organization() {
  return { '@type': 'Organization', '@id': `${ORIGIN}/#organization`, name: 'Materia Hub', url: `${ORIGIN}/`, logo: { '@type': 'ImageObject', url: `${ORIGIN}/images/materiahublogo.png` } };
}

function breadcrumbs(items) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map((item, index) => ({ '@type':'ListItem', position:index + 1, name:item.name, item:ORIGIN + item.url })) };
}

function head({ language, title, description, pathname, routes, graph, image, type = 'website' }) {
  const alternates = LANGUAGES.map(lang => `<link rel="alternate" hreflang="${HTML_LANG[lang]}" href="${ORIGIN}${e(routes[lang])}">`).join('\n');
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${ORIGIN}${e(pathname)}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${ORIGIN}${e(routes.el)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Materia Hub">
<meta property="og:locale" content="${OG_LOCALE[language]}">
${LANGUAGES.filter(lang => lang !== language).map(lang => `<meta property="og:locale:alternate" content="${OG_LOCALE[lang]}">`).join('\n')}
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${ORIGIN}${e(pathname)}">
<meta property="og:image" content="${ORIGIN}${e(image.src)}">
<meta property="og:image:width" content="${image.width}">
<meta property="og:image:height" content="${image.height}">
<meta property="og:image:alt" content="${e(image.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(title)}">
<meta name="twitter:description" content="${e(description)}">
<meta name="twitter:image" content="${ORIGIN}${e(image.src)}">
<meta name="twitter:image:alt" content="${e(image.alt)}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&amp;family=Montserrat:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/articles/articles.css">
<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>
<script type="application/json" id="materia-article-routes">${json(routes)}</script>
<script defer src="/ui.js"></script>
<script defer src="/articles/articles.js"></script>
<script defer src="/header.js"></script>
<script defer src="/footer.js"></script>
<script defer src="/cookies.js"></script>
</head>`;
}

function imageData(article, language) {
  return { ...article.imageInfo, src: `/articles/pics/${article.config.image}`, alt: article.imageInfo.placeholder ? COPY[language].image : (article.image_alt || article.title) };
}

function categoryIDs(config) {
  return [...new Set([config.category, ...(config.categories || [])])];
}

function categoryLabel(config, language) {
  return categoryIDs(config).map(category => COPY[language].categories[category]).join(' · ');
}

function imageCaption(article, language) {
  const copy = COPY[language], source = article.image_source;
  const description = article.image_caption ? `<span class="article-image-description">${e(article.image_caption)}</span>` : '';
  const credit = source.credit ? ` · ${copy.photography}: ${e(source.credit)}` : '';
  return `<figcaption>${description}<span class="article-image-credit">${copy.imageSource}: <a href="${e(safeHref(source.page_url, language))}" target="_blank" rel="noopener noreferrer">${e(source.name)}</a>${credit}</span></figcaption>`;
}

function card(article, language, { lead = false, related = false } = {}) {
  const copy = COPY[language], image = imageData(article, language), level = related ? 'h3' : 'h2';
  return `<article class="journal-card${lead ? ' journal-card--lead' : ''}" ${related ? 'data-related-article' : 'data-article-card'}="${article.number}" data-category="${e(categoryIDs(article.config).join(' '))}">
<a class="journal-card-link" href="${e(articleURL(article, language))}">
<div class="journal-card-media"><img src="${e(image.src)}" width="${image.width}" height="${image.height}" alt="${image.placeholder ? '' : e(image.alt)}" decoding="async" ${lead ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'}><span class="journal-card-number" aria-hidden="true">${String(article.number).padStart(2, '0')}</span><span class="journal-card-arrow" aria-hidden="true">${arrow}</span></div>
<div class="journal-card-copy"><p class="journal-card-meta"><span>${e(categoryLabel(article.config, language))}</span><span>${article.minutes} ${copy.minutes}</span></p><${level}>${e(article.title)}</${level}><p class="journal-card-excerpt">${e(article.meta_description)}</p><span class="journal-readmore">${copy.read}${arrow}</span></div>
</a></article>`;
}

function contactPanel(language) {
  const copy = COPY[language];
  return `<section class="journal-contact" aria-labelledby="journal-contact-title"><div class="journal-contact-copy"><p class="journal-kicker">${copy.contactKicker}</p><h2 id="journal-contact-title">${copy.contactTitle}</h2><p>${copy.contactText}</p></div><a class="journal-button" href="${rootURL(language)}#contact">${copy.contactButton}${arrow}</a></section>`;
}

function shell(language, pathname, routes, content, metadata, ui, detail = false) {
  return `<!doctype html>
<html lang="${HTML_LANG[language]}" data-site-locale="${language}">
${head({ language, pathname, routes, ...metadata })}
<body id="top" class="journal-page ${detail ? 'journal-article' : 'journal-index'}">
<a class="journal-skip-link" href="#main">${COPY[language].skip}</a>
<div id="site-header">${ui.header(language, pathname, '', '', routes)}</div>
${detail ? '<div class="article-progress" aria-hidden="true"><span data-reading-progress></span></div>' : ''}
<main id="main" class="journal-shell">${content}</main>
<div id="site-footer">${ui.footer(language)}</div>
</body></html>\n`;
}

function renderIndex(language, all, ui) {
  const copy = COPY[language], articles = all[language], pathname = indexURL(language);
  const routes = Object.fromEntries(LANGUAGES.map(lang => [lang, indexURL(lang)]));
  const graph = [organization(), {
    '@type': 'CollectionPage', '@id': ORIGIN + pathname + '#page', url: ORIGIN + pathname,
    name: copy.title, description: copy.description, inLanguage: HTML_LANG[language],
    isPartOf: { '@type':'WebSite', '@id': ORIGIN + '/#website', url: ORIGIN + '/', name: 'Materia Hub' },
    mainEntity: { '@type': 'ItemList', numberOfItems: articles.length,
      itemListElement: articles.map((article, index) => ({ '@type': 'ListItem', position: index + 1, url: ORIGIN + articleURL(article, language), name: article.title })) },
  }, breadcrumbs([{ name: copy.home, url: rootURL(language) }, { name: copy.name, url: pathname }])];
  const content = `
<header class="journal-masthead"><p class="journal-kicker">${copy.journal}<span class="journal-count">12 ${copy.plural}</span></p><h1 class="journal-title">${copy.heading}</h1><p class="journal-intro">${copy.intro}</p></header>
<nav class="journal-filters" aria-label="${copy.topics}" hidden><button type="button" data-category="all" aria-pressed="true">${copy.all}</button>${Object.entries(copy.categories).map(([key, label]) => `<button type="button" data-category="${key}" aria-pressed="false">${e(label)}</button>`).join('')}</nav>
<p class="journal-filter-status" data-filter-status data-singular="${copy.singular}" data-plural="${copy.plural}" role="status" aria-live="polite">12 ${copy.plural}</p>
<div class="journal-grid">${articles.map((article, index) => card(article, language, { lead: index === 0 })).join('\n')}</div>
${contactPanel(language)}`;
  return { pathname, routes, html: shell(language, pathname, routes, content, { title: copy.title, description: copy.description, graph, image: imageData(articles[0], language) }, ui) };
}

function dateLabel(date, language) {
  return new Intl.DateTimeFormat(HTML_LANG[language], { dateStyle: 'long', timeZone: 'Europe/Athens' }).format(new Date(date.length === 10 ? date + 'T12:00:00+02:00' : date));
}

function renderArticle(article, language, all, ui) {
  const copy = COPY[language], pathname = articleURL(article, language), image = imageData(article, language);
  const routes = Object.fromEntries(LANGUAGES.map(lang => [lang, articleURL(all[lang].find(a => a.number === article.number), lang)]));
  const rendered = markdown(article.article_markdown, language);
  const relatedIds = [...new Set((article.internal_links || []).map(link => link.target_article).filter(id => id !== article.number))];
  for (const candidate of all[language]) if (candidate.number !== article.number && !relatedIds.includes(candidate.number) && relatedIds.length < 3) relatedIds.push(candidate.number);
  const related = relatedIds.slice(0, 3).map(id => all[language].find(a => a.number === id));
  if (related.some(a => !a)) throw new Error(`Article ${article.number}: related target missing`);
  const articleSchema = {
    '@type': 'Article', '@id': ORIGIN + pathname + '#article', url: ORIGIN + pathname,
    mainEntityOfPage: { '@type':'WebPage', '@id': ORIGIN + pathname },
    headline: article.title, description: article.meta_description, inLanguage: HTML_LANG[language],
    articleSection: categoryIDs(article.config).map(category => copy.categories[category]), wordCount: article.words,
    author: { '@type':'Organization', name:'Materia Hub', url:ORIGIN + rootURL(language) + '#about' },
    publisher: { '@id': ORIGIN + '/#organization' },
    isPartOf: { '@type':'CollectionPage', '@id': ORIGIN + indexURL(language) + '#page' },
  };
  // An abstract placeholder is deliberately not represented as a real article photo.
  // Replacing the WebP automatically enables the real image in schema on next build.
  if (!image.placeholder) articleSchema.image = {
    '@type':'ImageObject', url: ORIGIN + image.src, width: image.width, height: image.height,
    caption: article.image_caption || image.alt,
    creditText: article.image_source.name + (article.image_source.credit ? ' / ' + article.image_source.credit : ''),
  };
  for (const field of ['datePublished','dateModified']) if (article.config[field]) articleSchema[field] = article.config[field];
  const graph = [organization(), articleSchema, breadcrumbs([{ name:copy.home, url:rootURL(language) }, { name:copy.name, url:indexURL(language) }, { name:article.title, url:pathname }])];
  const dates = [['datePublished', copy.published], ['dateModified', copy.updated]].filter(([field]) => article.config[field]).map(([field,label]) => `<span>${label}: <time datetime="${e(article.config[field])}">${e(dateLabel(article.config[field], language))}</time></span>`).join('');
  const content = `
<nav class="journal-breadcrumb" aria-label="${copy.breadcrumbs}"><ol><li><a href="${rootURL(language)}">${copy.home}</a></li><li><a href="${indexURL(language)}">${copy.name}</a></li><li aria-current="page">${e(article.title)}</li></ol></nav>
<header class="article-heading"><p class="journal-kicker">${e(categoryLabel(article.config, language))}<span aria-hidden="true">${String(article.number).padStart(2, '0')}</span></p><h1 class="article-title">${e(article.title)}</h1><p class="article-deck">${e(article.meta_description)}</p><div class="article-meta"><a href="${rootURL(language)}#about" rel="author">${copy.author}</a><span>${article.minutes} ${copy.minutes}</span>${dates}</div></header>
<figure class="article-hero"><img src="${e(image.src)}" alt="${e(image.alt)}" width="${image.width}" height="${image.height}" fetchpriority="high" decoding="async">${image.placeholder ? `<figcaption>${copy.illustration}</figcaption>` : imageCaption(article, language)}</figure>
<div class="article-layout"><aside class="article-sidebar"><nav class="article-toc" aria-label="${copy.toc}"><p class="article-toc-label">${copy.toc}</p><ol>${rendered.headings.map(heading => `<li><a href="#${heading.id}">${e(heading.text)}</a></li>`).join('')}</ol></nav></aside><div class="article-reading"><article class="journal-prose">${rendered.html}</article><footer class="article-end"><a href="${indexURL(language)}">${copy.back}${arrow}</a><button type="button" data-copy-link data-copied-label="${copy.copied}" hidden>${copy.share}</button><span data-copy-status class="article-copy-status" role="status" aria-live="polite"></span></footer></div></div>
<section class="journal-related" aria-labelledby="related-heading"><p class="journal-kicker">${copy.journal}</p><h2 id="related-heading">${copy.related}</h2><div class="journal-related-grid">${related.map(item => card(item, language, { related: true })).join('\n')}</div></section>`;
  return { pathname, routes, html: shell(language, pathname, routes, content, { title: article.seo_title, description: article.meta_description, graph, image, type:'article' }, ui, true) };
}

function sitemapEntry(page) {
  return `  <url>\n    <loc>${ORIGIN}${e(page.pathname)}</loc>\n${LANGUAGES.map(lang => `    <xhtml:link rel="alternate" hreflang="${HTML_LANG[lang]}" href="${ORIGIN}${e(page.routes[lang])}"/>`).join('\n')}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}${e(page.routes.el)}"/>\n  </url>`;
}

export async function buildArticles({ root, output, ui }) {
  const source = path.join(root, 'articles');
  const catalog = JSON.parse(await readFile(path.join(source, 'catalog.json'), 'utf8'));
  if (catalog.articles.length !== 12 || new Set(catalog.articles.map(a => a.number)).size !== 12) throw new Error('Article catalog must contain exactly 12 unique entries');
  const all = { el:[], en:[], pt:[] };
  for (const config of catalog.articles) {
    if (!COPY.el.categories[config.category] || !/^[a-z0-9-]+\.webp$/.test(config.image)) throw new Error(`Invalid article configuration ${config.number}`);
    if (config.categories !== undefined && (!Array.isArray(config.categories) || config.categories.some(category => !Object.hasOwn(COPY.el.categories, category)))) throw new Error(`Invalid article categories ${config.number}`);
    for (const field of ['datePublished', 'dateModified']) if (config[field] && (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(config[field]) || Number.isNaN(Date.parse(config[field])))) throw new Error(`Invalid ${field} on article ${config.number}`);
    const bytes = await readFile(path.join(source, 'pics', config.image));
    const dimensions = webpDimensions(bytes);
    const imageInfo = { ...dimensions, placeholder:createHash('sha256').update(bytes).digest('hex') === catalog.placeholder_sha256 };
    for (const language of LANGUAGES) {
      const article = JSON.parse(await readFile(path.join(source, 'content', language, String(config.number).padStart(2,'0') + '.json'), 'utf8'));
      validateArticle(article, language, config.number);
      const words = wordCount(article.article_markdown);
      all[language].push({ ...article, config, imageInfo, words, minutes:Math.max(1, Math.ceil(words / 190)) });
    }
  }
  for (const language of LANGUAGES) if (new Set(all[language].map(a => a.slug)).size !== all[language].length) throw new Error(`Duplicate article slug for ${language}`);
  for (const name of ['articles.css','articles.js']) await access(path.join(source,name));
  const pages = [];
  for (const language of LANGUAGES) {
    pages.push(renderIndex(language, all, ui));
    for (const article of all[language]) pages.push(renderArticle(article, language, all, ui));
  }
  const usedPaths = new Set();
  for (const page of pages) {
    if (usedPaths.has(page.pathname)) throw new Error(`Duplicate article URL ${page.pathname}`);
    usedPaths.add(page.pathname);
    const tree = parseHTML(page.html);
    if (findAll(tree, node => node.tag === 'h1').length !== 1) throw new Error(`Exactly one H1 required: ${page.pathname}`);
    const destination = path.join(output, page.pathname.slice(1), 'index.html');
    await mkdir(path.dirname(destination), { recursive:true });
    await writeFile(destination, page.html);
  }
  const publicDir = path.join(output, 'articles');
  await mkdir(path.join(publicDir,'pics'), { recursive:true });
  for (const name of ['articles.css','articles.js']) await cp(path.join(source,name),path.join(publicDir,name));
  for (const config of catalog.articles) await cp(path.join(source,'pics',config.image),path.join(publicDir,'pics',config.image));
  return { generated:pages.length, sitemapEntries:pages.map(sitemapEntry).join('\n'), routes:pages.map(p => p.pathname) };
}
