/* Build the three public language editions from one maintained page per topic.
   Run: npm run build (or node tools/build.mjs). No npm dependencies are required. */
import { readFile, writeFile, readdir, mkdir, cp, rm, rename, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseHTML, serialize, walk, findAll, one, fragment, escapeAttribute } from './html.mjs';
import { buildArticles } from '../articles/build.mjs';
import { createCatalog } from '../server/catalog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'dist');
const STAGING = path.join(ROOT, '.dist-build');
const ORIGIN = 'https://materiahub.gr';
const LANGUAGES = ['el', 'en', 'pt'];
const HTML_LANG = { el: 'el', en: 'en', pt: 'pt-PT' };
const SUBJECTS = {
  el: 'Νέο μήνυμα από το Materia Hub',
  en: 'New message from Materia Hub (English website)',
  pt: 'Nova mensagem da Materia Hub (website em Português)'
};
const REQUIRED_SCRIPTS = ['language.js', 'ui.js', 'header.js', 'footer.js', 'script.js', 'cookies.js'];
const NO_SCRIPT_FALLBACK = '<noscript><style>.page-loader{display:none!important}.reveal,.reveal-from-right,.reveal-from-left,.reveal-from-bottom{opacity:1!important;transform:none!important}</style></noscript>';

function localeRoot(language) { return language === 'el' ? '/' : '/' + language + '/'; }
function pageURL(file, language) { return localeRoot(language) + (file === 'index.html' ? '' : file); }
function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }

function validateDictionary(file, source, dictionary) {
  if (!dictionary || typeof dictionary !== 'object' || Array.isArray(dictionary)) throw new Error(file + ': invalid translation dictionary');
  const keys = Object.keys(dictionary.el || {}).sort();
  if (!keys.length) throw new Error(file + ': empty Greek dictionary');
  for (const language of LANGUAGES) {
    const values = dictionary[language];
    if (!values || JSON.stringify(Object.keys(values).sort()) !== JSON.stringify(keys)) {
      throw new Error(file + ': translation key coverage differs for ' + language);
    }
    for (const key of keys) if (typeof values[key] !== 'string') throw new Error(file + ': non-string translation ' + language + '.' + key);
  }
  const tree = parseHTML(source);
  walk(tree, (node, ancestors) => {
    const translated = [...node.attributes.keys()].filter(name => name === 'data-i18n' || name.startsWith('data-i18n-'));
    if (translated.length && ancestors.some(ancestor => ancestor.has('data-i18n'))) {
      throw new Error(file + ': nested translation inside ' + ancestors.find(a => a.has('data-i18n')).get('data-i18n'));
    }
    for (const attr of translated) {
      const key = node.get(attr);
      if (!own(dictionary.el, key)) throw new Error(file + ': missing translation key ' + key);
    }
  });
}

function translate(tree, dictionary, language) {
  walk(tree, node => {
    if (node.has('data-i18n')) {
      const value = dictionary[language][node.get('data-i18n')];
      // Script/style text must remain raw; normal content is parsed as HTML fragments.
      node.children = ['script', 'style', 'textarea', 'title'].includes(node.tag) ? [value] : fragment(value);
    }
    for (const attr of [...node.attributes.keys()]) {
      if (attr.startsWith('data-i18n-')) node.set(attr.slice('data-i18n-'.length), dictionary[language][node.get(attr)]);
    }
  });
}

function absoluteAsset(value) {
  if (!value || /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(value)) return value;
  return new URL(value, ORIGIN + '/').pathname + new URL(value, ORIGIN + '/').search + new URL(value, ORIGIN + '/').hash;
}

function normalizeCss(css) {
  return css.replace(/url\(\s*(["']?)([^"')\s]+)\1\s*\)/gi, (whole, quote, url) => {
    const absolute = absoluteAsset(url);
    return absolute === url ? whole : 'url(' + (quote || '"') + absolute + (quote || '"') + ')';
  });
}

function localizedHref(value, language, file, knownPages) {
  if (!value || value.startsWith('#') || /^(?:mailto:|tel:|data:|javascript:)/i.test(value)) return value;
  let url;
  try { url = new URL(value, ORIGIN + '/' + file); } catch { return value; }
  if (url.origin !== ORIGIN) return value;
  let pathname = url.pathname.replace(/^\/(?:en|pt)(?=\/|$)/, '') || '/';
  const page = pathname === '/' || pathname === '/index.html' ? 'index.html' : pathname.slice(1);
  if (!knownPages.has(page)) return value;
  return pageURL(page, language) + url.search + url.hash;
}

function normalizeLinksAndAssets(tree, language, file, knownPages) {
  walk(tree, node => {
    if (node.tag === 'a' && node.has('href') && !node.has('data-language')) {
      node.set('href', localizedHref(node.get('href'), language, file, knownPages));
    }
    for (const attribute of ['src', 'poster', 'data-image']) {
      if (node.has(attribute)) node.set(attribute, absoluteAsset(node.get(attribute)));
    }
    if (node.tag === 'link' && node.has('href') && /(?:stylesheet|icon|preload|manifest)/i.test(node.get('rel') || '')) {
      node.set('href', absoluteAsset(node.get('href')));
    }
    if (node.has('style')) node.set('style', normalizeCss(node.get('style')));
    if (node.tag === 'style') node.children = node.children.map(part => typeof part === 'string' ? normalizeCss(part) : part);
    if (node.has('data-language')) {
      if (node.get('data-language') === language) node.set('aria-current', 'true');
      else node.remove('aria-current');
    }
    if (node.tag === 'input' && node.get('type') === 'hidden') {
      if (node.get('name') === '_next') node.set('value', ORIGIN + pageURL('thank-you.html', language));
      if (node.get('name') === '_url') node.set('value', ORIGIN + pageURL(file, language));
      if (node.get('name') === '_subject') node.set('value', SUBJECTS[language]);
    }
  });
}

function ensureSharedScripts(head, basename) {
  const scripts = ['/translations/' + basename + '.js', '/ui.js', '/language.js'];
  head.children = head.children.filter(node => typeof node === 'string' || node.tag !== 'script' || !scripts.some(src => (node.get('src') || '').split('?')[0] === src));
  let index = head.children.findIndex(node => typeof node !== 'string' && node.tag === 'script' && node.has('src'));
  if (index < 0) index = head.children.length;
  head.children.splice(index, 0, ...fragment('\n' + scripts.map(src => '<script defer src="' + src + '"></script>').join('\n') + '\n'));
}

function setMetadata(tree, head, file, language) {
  const html = one(tree, node => node.tag === 'html', 'html element');
  html.set('lang', HTML_LANG[language]);
  html.set('data-site-locale', language);
  head.children = head.children.filter(node => {
    if (typeof node === 'string' || node.tag !== 'link') return true;
    const rel = (node.get('rel') || '').toLowerCase();
    return rel !== 'canonical' && !(rel === 'alternate' && node.has('hreflang'));
  });
  const canonical = ORIGIN + pageURL(file, language);
  const alternates = LANGUAGES.map(lang => '<link rel="alternate" hreflang="' + HTML_LANG[lang] + '" href="' + ORIGIN + pageURL(file, lang) + '">');
  alternates.push('<link rel="alternate" hreflang="x-default" href="' + ORIGIN + pageURL(file, 'el') + '">');
  head.children.push(...fragment('\n<link rel="canonical" href="' + canonical + '">\n' + alternates.join('\n') + '\n' + NO_SCRIPT_FALLBACK + '\n'));
  for (const meta of findAll(head, node => node.tag === 'meta' && node.get('property') === 'og:url')) meta.set('content', canonical);
}

function render(file, source, dictionary, language, ui, knownPages, carpetCatalog) {
  const tree = parseHTML(source);
  translate(tree, dictionary, language);
  const head = one(tree, node => node.tag === 'head', 'head element');
  const pathname = pageURL(file, language);
  for (const container of findAll(tree, node => node.get('id') === 'site-header')) container.children = fragment(ui.header(language, pathname));
  for (const container of findAll(tree, node => node.get('id') === 'site-footer')) container.children = fragment(ui.footer(language));
  normalizeLinksAndAssets(tree, language, file, knownPages);
  ensureSharedScripts(head, file.slice(0, -5));
  setMetadata(tree, head, file, language);
  const carpetCategory = carpetCatalog.categories[file.slice(0, -5)];
  if (carpetCategory) {
    const url = ORIGIN + pageURL(file, language);
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': url,
      url,
      name: dictionary[language]['meta.title'],
      description: dictionary[language]['meta.description'],
      inLanguage: HTML_LANG[language],
      image: ORIGIN + carpetCategory.hero_image,
      isBasedOn: carpetCategory.source_url,
      publisher: { '@type': 'Organization', name: 'Materia Hub', url: ORIGIN + '/' },
      mainEntity: {
        '@type': 'ItemList',
        name: carpetCategory.title + ' — Tapibel',
        numberOfItems: carpetCategory.products.length,
        itemListElement: carpetCategory.products.map((product, index) => ({
          '@type': 'ListItem', position: index + 1, name: product.name, url: product.url
        }))
      }
    };
    const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
    head.children.push(...fragment('\n<script type="application/ld+json" id="materia-carpet-schema">' + json + '</script>\n'));
  }
  const noindex = findAll(head, node => node.tag === 'meta' && (node.get('name') || '').toLowerCase() === 'robots').some(node => /\bnoindex\b/i.test(node.get('content') || ''));
  return { html: serialize(tree), noindex };
}

function sitemap(pages) {
  const entries = [];
  for (const file of pages) {
    const alternates = LANGUAGES.map(language => '    <xhtml:link rel="alternate" hreflang="' + HTML_LANG[language] + '" href="' + escapeAttribute(ORIGIN + pageURL(file, language)) + '"/>');
    alternates.push('    <xhtml:link rel="alternate" hreflang="x-default" href="' + escapeAttribute(ORIGIN + pageURL(file, 'el')) + '"/>');
    for (const language of LANGUAGES) entries.push('  <url>\n    <loc>' + escapeAttribute(ORIGIN + pageURL(file, language)) + '</loc>\n' + alternates.join('\n') + '\n  </url>');
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + entries.join('\n') + '\n</urlset>\n';
}

async function build() {
  const entries = await readdir(ROOT, { withFileTypes: true });
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.html')).map(entry => entry.name).sort();
  if (!files.includes('index.html')) throw new Error('Missing source index.html');
  const knownPages = new Set(files);
  const carpetCatalog = JSON.parse(await readFile(path.join(ROOT, 'tapibel-catalog.json'), 'utf8'));
  const sources = new Map();
  // Validate all input before replacing a previous successful deployment folder.
  for (const script of REQUIRED_SCRIPTS) await access(path.join(ROOT, script));
  for (const file of files) {
    const source = await readFile(path.join(ROOT, file), 'utf8');
    const dictionary = JSON.parse(await readFile(path.join(ROOT, 'translations', file.slice(0, -5) + '.json'), 'utf8'));
    validateDictionary(file, source, dictionary);
    sources.set(file, { source, dictionary });
  }
  await import(pathToFileURL(path.join(ROOT, 'ui.js')).href);
  const ui = globalThis.MateriaUI;
  if (typeof ui?.header !== 'function' || typeof ui?.footer !== 'function') throw new Error('ui.js must expose MateriaUI.header and MateriaUI.footer');
  await rm(STAGING, { recursive: true, force: true });
  await mkdir(path.join(STAGING, 'translations'), { recursive: true });
  try {
    // Copy root public assets, preserving card pages and the complete image directory.
    for (const entry of entries) {
      if (entry.isDirectory() && ['images', 'card', 'tapibelimg'].includes(entry.name)) {
        await cp(path.join(ROOT, entry.name), path.join(STAGING, entry.name), { recursive: true });
      } else if (entry.isFile() && /\.(?:js|css|png|jpe?g|webp|gif|svg|ico|webmanifest|txt|pdf|woff2?)$/i.test(entry.name)) {
        await cp(path.join(ROOT, entry.name), path.join(STAGING, entry.name));
      }
    }
    const indexedPages = [];
    let generated = 0;
    for (const [file, { source, dictionary }] of sources) {
      const data = JSON.stringify(dictionary).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
      await writeFile(path.join(STAGING, 'translations', file.slice(0, -5) + '.js'), 'window.MateriaPageTranslations = ' + data + ';\n');
      let indexed = true;
      for (const language of LANGUAGES) {
        const rendered = render(file, source, dictionary, language, ui, knownPages, carpetCatalog);
        const target = path.join(STAGING, language === 'el' ? '' : language, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, rendered.html);
        indexed &&= !rendered.noindex;
        generated++;
      }
      if (indexed) indexedPages.push(file);
    }
    const articles = await buildArticles({ root: ROOT, output: STAGING, ui });
    // Validate all chatbot destinations against this build. Generated data
    // stays outside dist/ and is never part of the browser script.
    for (const language of LANGUAGES) {
      const docs = await createCatalog(ROOT, language);
      for (const { url, image } of docs) {
        if (image) await access(path.join(STAGING, image));
        if (url.startsWith('/')) await access(path.join(STAGING, url.split('#')[0]));
        else if (new URL(url).protocol !== 'https:') throw new Error('Unsupported chat link');
      }
      if (process.env.VERCEL === '1') {
        const directory = path.join(ROOT, 'server', 'generated');
        await mkdir(directory, { recursive:true });
        await writeFile(path.join(directory, language + '.json'), JSON.stringify(docs));
      }
      console.log('Chat (' + language + '): ' + docs.length + ' verified sources.');
    }
    const completeSitemap = sitemap(indexedPages).replace('</urlset>', articles.sitemapEntries + '\n</urlset>');
    await writeFile(path.join(STAGING, 'sitemap.xml'), completeSitemap);
    await rm(OUTPUT, { recursive: true, force: true });
    await rename(STAGING, OUTPUT);
    console.log(`Built ${files.length} maintained pages into ${generated} localized HTML pages in dist/.`);
    console.log(`Articles: ${articles.generated} localized pages, all under /articles/.`);
    console.log(`Sitemap: ${indexedPages.length * LANGUAGES.length + articles.generated} indexable URLs. Legacy /en/ and /pt/ URLs preserved.`);
  } catch (error) {
    await rm(STAGING, { recursive: true, force: true });
    throw error;
  }
}

build().catch(error => { console.error('Build failed:', error.message); process.exitCode = 1; });
