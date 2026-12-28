/* Independent checks for the built site. No browser, network or npm packages.
   Run after the build: node articles/verify.mjs [output-directory]
   This reads the output and source content; it never changes either. */
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML, findAll, walk } from '../tools/html.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://materiahub.gr';
const LANGUAGES = ['el', 'en', 'pt'];
const HTML_LANG = { el: 'el', en: 'en', pt: 'pt-PT' };
const articleRoot = language => language === 'el' ? '/articles/' : `/articles/${language}/`;
const homeRoot = language => language === 'el' ? '/' : `/${language}/`;
const hasClass = (node, name) => (node.get('class') || '').split(/\s+/).includes(name);
const relHas = (node, value) => (node.get('rel') || '').toLowerCase().split(/\s+/).includes(value);
const posix = value => value.split(path.sep).join('/');

function decodeEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return String(value).replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
    if (entity[0] !== '#') return named[entity.toLowerCase()] ?? whole;
    const number = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole;
  });
}

function textContent(node) {
  if (typeof node === 'string') return node.startsWith('<!--') ? '' : decodeEntities(node);
  if (['script', 'style'].includes(node.tag)) return '';
  return node.children.map(textContent).join(' ');
}

function normalizedText(value) {
  return (decodeEntities(value).normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
}

// Text extraction only, deliberately independent of the site's Markdown renderer.
function markdownText(value) {
  return String(value)
    .replace(/!?\[([^\]]+)\]\([^\n)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-+*]|\d+[.)])\s+/gm, '')
    .replace(/[`*_~|]/g, ' ');
}

async function filesBelow(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesBelow(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function publicPath(relativeFile) {
  const file = '/' + posix(relativeFile);
  return file.endsWith('/index.html') ? file.slice(0, -'index.html'.length) : file;
}

function schemaNodes(value, result = []) {
  if (Array.isArray(value)) value.forEach(item => schemaNodes(item, result));
  else if (value && typeof value === 'object') {
    if (value['@type']) result.push(value);
    Object.values(value).forEach(item => schemaNodes(item, result));
  }
  return result;
}

function schemaHasType(node, type) {
  return [node['@type']].flat().some(value => typeof value === 'string' && value.replace(/^https?:\/\/schema\.org\//, '') === type);
}

function schemaURL(value) {
  if (typeof value === 'string') return value;
  return value && typeof value === 'object' ? value.url || value['@id'] : undefined;
}

function webpDimensions(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') return null;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const type = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > bytes.length) return null;
    if (type === 'VP8X' && size >= 10) return [bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1];
    if (type === 'VP8L' && size >= 5 && bytes[start] === 0x2f) {
      const bits = bytes.readUInt32LE(start + 1);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    if (type === 'VP8 ' && size >= 10) return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
    offset = start + size + (size % 2);
  }
  return null;
}

export async function verifyArticles({ root = ROOT, output = path.join(root, 'dist') } = {}) {
  root = path.resolve(root);
  output = path.resolve(output);
  const errors = [];
  let assertions = 0;
  const check = (condition, context, message) => {
    assertions++;
    if (!condition) errors.push(`${context}: ${message}`);
    return Boolean(condition);
  };
  const finish = () => {
    if (errors.length) {
      const unique = [...new Set(errors)];
      const error = new Error(`${unique.length} integration problem(s):\n${unique.slice(0, 70).map(error => '  - ' + error).join('\n')}${unique.length > 70 ? `\n  … ${unique.length - 70} more.` : ''}`);
      error.problems = unique;
      throw error;
    }
  };
  const catalog = JSON.parse(await readFile(path.join(root, 'articles/catalog.json'), 'utf8'));
  const entries = catalog.articles;
  check(Array.isArray(entries) && entries.length === 12, 'catalog', 'expected 12 article definitions');
  check(new Set(entries?.map(entry => entry.number)).size === 12, 'catalog', 'article numbers must be unique');
  check(entries?.every(entry => Number.isInteger(entry.number) && entry.number >= 1 && entry.number <= 12), 'catalog', 'article numbers must be 1–12');
  finish();

  const content = new Map();
  for (const language of LANGUAGES) {
    const slugs = new Set();
    for (const entry of entries) {
      const filename = path.join(root, 'articles/content', language, String(entry.number).padStart(2, '0') + '.json');
      let data;
      try { data = JSON.parse(await readFile(filename, 'utf8')); }
      catch (error) { check(false, posix(path.relative(root, filename)), error.message); continue; }
      check(data.number === entry.number, filename, 'article number differs from catalog');
      check(typeof data.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug), filename, 'expected a bare, valid article slug');
      check(!slugs.has(data.slug), filename, 'duplicate localized slug');
      slugs.add(data.slug);
      check(typeof data.article_markdown === 'string' && normalizedText(markdownText(data.article_markdown)).split(' ').length >= 500, filename, 'source must contain a complete article, not a summary');
      for (const field of ['title', 'seo_title', 'meta_description', 'image_alt']) check(typeof data[field] === 'string' && data[field].trim(), filename, `missing ${field}`);
      content.set(`${language}:${entry.number}`, data);
    }
  }
  finish();
  for (const entry of entries) {
    const versions = LANGUAGES.map(language => normalizedText(markdownText(content.get(`${language}:${entry.number}`).article_markdown)));
    check(new Set(versions).size === LANGUAGES.length, `article ${entry.number}`, 'localized source bodies must be distinct');
  }

  const expectedPages = [];
  const groups = [];
  const indexGroup = Object.fromEntries(LANGUAGES.map(language => [language, articleRoot(language)]));
  groups.push(indexGroup);
  for (const language of LANGUAGES) expectedPages.push({ language, pathname: indexGroup[language], routes: indexGroup, index: true });
  for (const entry of entries) {
    const routes = Object.fromEntries(LANGUAGES.map(language => [language, articleRoot(language) + content.get(`${language}:${entry.number}`).slug + '/']));
    groups.push(routes);
    for (const language of LANGUAGES) expectedPages.push({ language, pathname: routes[language], routes, entry, data: content.get(`${language}:${entry.number}`), index: false });
  }
  const allFiles = await filesBelow(output);
  const relativeFiles = allFiles.map(file => posix(path.relative(output, file)));
  const articleHTML = relativeFiles.filter(file => file.startsWith('articles/') && file.endsWith('.html'));
  check(articleHTML.length === 39, 'dist/articles', `expected 39 HTML pages, found ${articleHTML.length}`);
  const expectedArticleFiles = new Set(expectedPages.map(page => page.pathname.slice(1) + 'index.html'));
  for (const file of articleHTML) check(expectedArticleFiles.has(file), file, 'unexpected article route');
  for (const file of relativeFiles) {
    check(!/^articles\/(?:content(?:\/|$)|catalog\.json$|(?:build|verify)\.mjs$)/.test(file) && !/(?:^|\/)content\.json$/i.test(file), file, 'source content or build tooling was exposed in the public output');
  }

  const sourceRootPages = (await readdir(root, { withFileTypes: true })).filter(entry => entry.isFile() && entry.name.endsWith('.html')).map(entry => entry.name);
  check(sourceRootPages.length === 12, 'source pages', `expected twelve maintained root pages, found ${sourceRootPages.length}`);
  const oldPages = LANGUAGES.flatMap(language => sourceRootPages.map(file => ({ language, file: (language === 'el' ? '' : language + '/') + file })));
  const generatedFiles = [...expectedArticleFiles, ...oldPages.map(page => page.file)];
  check(new Set(generatedFiles).size === 75, 'generated pages', 'expected 39 article pages and 36 localized main pages');
  const preservedCardFiles = relativeFiles.filter(file => file.startsWith('card/') && file.endsWith('.html'));
  const sourceCardFiles = (await filesBelow(path.join(root, 'card'))).filter(file => file.endsWith('.html')).map(file => posix(path.relative(root, file)));
  for (const file of sourceCardFiles) check(preservedCardFiles.includes(file), file, 'existing card page was not preserved');
  const allowedHTML = new Set([...generatedFiles, ...preservedCardFiles]);
  for (const file of relativeFiles.filter(file => file.endsWith('.html'))) check(allowedHTML.has(file), file, 'unexpected public HTML page');

  const pages = new Map();
  for (const file of generatedFiles) {
    try {
      const source = await readFile(path.join(output, file), 'utf8');
      const tree = parseHTML(source);
      pages.set(publicPath(file), { file, tree, source });
    } catch (error) { check(false, file, 'cannot read/parse generated page: ' + error.message); }
  }

  const resolvedFiles = new Map();
  async function localFile(raw, from, context) {
    if (!raw || raw.startsWith('#')) return null;
    let url;
    try { url = new URL(raw, ORIGIN + from); }
    catch { check(false, context, `invalid URL ${raw}`); return null; }
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (url.hostname !== 'materiahub.gr' && url.hostname !== 'www.materiahub.gr') return null;
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); }
    catch { check(false, context, `malformed encoded local URL ${raw}`); return null; }
    const filename = path.resolve(output, '.' + pathname);
    if (!check(filename === output || filename.startsWith(output + path.sep), context, `URL escapes output: ${raw}`)) return null;
    if (!resolvedFiles.has(filename)) resolvedFiles.set(filename, (async () => {
      try {
        const info = await stat(filename);
        if (info.isFile()) return filename;
        if (info.isDirectory()) {
          const index = path.join(filename, 'index.html');
          if ((await stat(index)).isFile()) return index;
        }
      } catch { /* Report a missing local target at its referring page. */ }
      return null;
    })());
    const target = await resolvedFiles.get(filename);
    check(Boolean(target), context, `local target does not exist: ${raw}`);
    return target;
  }

  const imageInfo = new Map();
  async function getImageInfo(filename) {
    if (!imageInfo.has(filename)) imageInfo.set(filename, (async () => {
      const bytes = await readFile(filename);
      return { dimensions: webpDimensions(bytes), hash: createHash('sha256').update(bytes).digest('hex') };
    })());
    return imageInfo.get(filename);
  }

  const cssQueue = new Set();
  const queueArticleCSS = filename => {
    if (filename?.startsWith(path.join(output, 'articles') + path.sep) && filename.endsWith('.css')) cssQueue.add(filename);
  };
  async function checkCSS(css, from, context) {
    const urls = [...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi)].map(match => match[1] ?? match[2] ?? match[3].trim());
    urls.push(...[...css.matchAll(/@import\s+["']([^"']+)["']/gi)].map(match => match[1]));
    for (const url of urls) {
      const target = await localFile(url, from, context);
      queueArticleCSS(target);
    }
  }

  for (const [pathname, page] of pages) {
    // Legacy page content and shared CSS predate the articles feature. Inspect
    // new-page assets strictly; legacy pages are checked for navigation below.
    if (!pathname.startsWith('/articles/')) continue;
    const nodes = [];
    const ancestorsByNode = new Map();
    walk(page.tree, (node, ancestors) => { nodes.push(node); ancestorsByNode.set(node, ancestors); });
    for (const node of nodes) {
      for (const attribute of ['href', 'src', 'poster', 'data-image']) {
        if (!node.has(attribute)) continue;
        const target = await localFile(node.get(attribute), pathname, `${page.file} <${node.tag}> ${attribute}`);
        queueArticleCSS(target);
      }
      if (node.has('srcset') && !node.get('srcset').trim().startsWith('data:')) {
        for (const candidate of node.get('srcset').split(',')) await localFile(candidate.trim().split(/\s+/)[0], pathname, `${page.file} srcset`);
      }
      if (node.has('style')) await checkCSS(node.get('style'), pathname, `${page.file} inline style`);
      if (node.tag === 'style') await checkCSS(node.children.join(''), pathname, `${page.file} style`);
      if (node.tag === 'img' && /^\/articles\/pics\//.test(node.get('src') || '')) {
        const context = `${page.file} image ${node.get('src')}`;
        const ancestors = ancestorsByNode.get(node) || [];
        const inCard = ancestors.some(ancestor => ancestor.has('data-article-card') || ancestor.has('data-related-article'));
        const labeledCardLink = inCard && ancestors.some(ancestor => ancestor.tag === 'a' && normalizedText(textContent(ancestor)).length > 15);
        check(node.has('alt') && (Boolean(node.get('alt').trim()) || labeledCardLink), context, 'image needs alt text, or an explicit empty alt on a decorative thumbnail inside a visibly labeled card link');
        const width = Number(node.get('width'));
        const height = Number(node.get('height'));
        check(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0, context, 'image needs positive width and height attributes');
        const filename = await localFile(node.get('src'), pathname, context);
        if (filename) {
          const info = await getImageInfo(filename);
          check(Boolean(info.dimensions), context, 'could not read WebP image dimensions');
          if (info.dimensions) check(Math.abs(width / height - info.dimensions[0] / info.dimensions[1]) < 0.01, context, 'image dimensions do not preserve the source aspect ratio');
        }
      }
    }
  }
  for (const filename of cssQueue) await checkCSS(await readFile(filename, 'utf8'), '/' + posix(path.relative(output, filename)), posix(path.relative(output, filename)));

  function oneNode(tree, predicate, context, description) {
    const nodes = findAll(tree, predicate);
    check(nodes.length === 1, context, `expected one ${description}, found ${nodes.length}`);
    return nodes[0];
  }
  function headerCheck(page, language, isArticle, isIndex) {
    const header = oneNode(page.tree, node => node.get('id') === 'site-header', page.file, 'shared header container');
    if (!header) return;
    for (const className of ['desktop-nav', 'mobile-menu']) {
      const nav = oneNode(header, node => hasClass(node, className), page.file, className);
      if (!nav) continue;
      const flooring = oneNode(nav, node => node.get('data-nav-dropdown') === 'flooring' ||
        node.get('data-mobile-dropdown') === 'flooring', page.file, className + ' flooring dropdown');
      if (flooring) {
        const marine = oneNode(flooring, node => node.tag === 'a' &&
          node.get('href') === homeRoot(language) + 'marine-hospitality-floor.html', page.file, 'localized marine flooring link');
        if (marine) check((marine.get('aria-current') === 'page') === page.file.endsWith('marine-hospitality-floor.html'),
          page.file, className + ' marine flooring link has incorrect current-page state');
      }
      const links = findAll(nav, node => node.tag === 'a' && node.get('href') === articleRoot(language));
      check(links.length === 1, page.file, `${className} must contain one articles link in the page language`);
      if (isArticle && links[0]) check(links[0].get('aria-current') === (isIndex ? 'page' : 'location'), page.file, `${className} articles link has incorrect current-page state`);
    }
    if (isArticle) {
      const hrefs = findAll(header, node => node.tag === 'a').map(node => node.get('href'));
      for (const anchor of ['top', 'about', 'contact']) {
        check(hrefs.includes(homeRoot(language) + '#' + anchor), page.file, `header #${anchor} must lead to the localized homepage`);
        check(!hrefs.includes('#' + anchor), page.file, `header #${anchor} incorrectly points inside the article`);
      }
    }
  }

  for (const { language, file } of oldPages) {
    const page = pages.get(publicPath(file));
    // The existing thank-you page deliberately has no shared navigation.
    if (page && !file.endsWith('thank-you.html')) {
      headerCheck(page, language, false, false);
      const header = findAll(page.tree, node => node.get('id') === 'site-header')[0];
      if (header) {
        for (const link of findAll(header, node => node.tag === 'a' && node.has('href'))) await localFile(link.get('href'), publicPath(file), `${file} shared navigation`);
      }
    }
  }

  const alternateMaps = new Map();
  for (const expected of expectedPages) {
    const { language, pathname, routes, data, entry, index } = expected;
    const page = pages.get(pathname);
    if (!page) continue;
    const context = page.file;
    const canonicalURL = ORIGIN + pathname;
    const html = oneNode(page.tree, node => node.tag === 'html', context, 'html element');
    check(html?.get('lang') === HTML_LANG[language], context, 'html language does not match the route');
    const body = oneNode(page.tree, node => node.tag === 'body', context, 'body element');
    check(body && hasClass(body, 'journal-page') && hasClass(body, index ? 'journal-index' : 'journal-article'), context, 'incorrect journal page classes');
    const h1 = oneNode(page.tree, node => node.tag === 'h1', context, 'h1');
    check(Boolean(h1 && normalizedText(textContent(h1))), context, 'h1 is empty');
    const canonical = oneNode(page.tree, node => node.tag === 'link' && relHas(node, 'canonical'), context, 'canonical link');
    check(canonical?.get('href') === canonicalURL, context, 'canonical must be the current public URL');
    const alternates = findAll(page.tree, node => node.tag === 'link' && relHas(node, 'alternate') && node.has('hreflang'));
    check(alternates.length === 4, context, 'expected three language alternates and x-default');
    const alternateMap = new Map(alternates.map(node => [node.get('hreflang'), node.get('href')]));
    check(alternateMap.size === alternates.length, context, 'duplicate hreflang values');
    for (const target of LANGUAGES) check(alternateMap.get(HTML_LANG[target]) === ORIGIN + routes[target], context, `incorrect ${HTML_LANG[target]} alternate`);
    check(alternateMap.get('x-default') === ORIGIN + routes.el, context, 'x-default must use the Greek edition');
    alternateMaps.set(pathname, alternateMap);
    const robots = findAll(page.tree, node => node.tag === 'meta' && node.get('name')?.toLowerCase() === 'robots');
    check(!robots.some(node => /\bnoindex\b/i.test(node.get('content') || '')), context, 'article section should be indexable');
    headerCheck(page, language, true, index);
    const routeScript = oneNode(page.tree, node => node.tag === 'script' && node.get('id') === 'materia-article-routes', context, 'article route map');
    if (routeScript) {
      try {
        const routeMap = JSON.parse(routeScript.children.join(''));
        for (const target of LANGUAGES) check(routeMap[target] === routes[target], context, `route map differs for ${target}`);
      } catch (error) { check(false, context, 'invalid route-map JSON: ' + error.message); }
    }
    const switches = findAll(page.tree, node => node.tag === 'a' && node.has('data-language'));
    for (const target of LANGUAGES) check(switches.filter(node => node.get('data-language') === target && node.get('href') === routes[target]).length === 1, context, `language switch does not point to the ${target} counterpart`);
    const scripts = findAll(page.tree, node => node.tag === 'script' && node.has('src')).map(node => node.get('src').split('?')[0]);
    check(!scripts.includes('/language.js'), context, 'article pages must not load the legacy in-place language runtime');
    check(scripts.includes('/articles/articles.js'), context, 'missing article runtime');
    check(scripts.indexOf('/articles/articles.js') < scripts.indexOf('/header.js') && scripts.indexOf('/articles/articles.js') < scripts.indexOf('/footer.js'), context, 'article runtime must load before shared header and footer');

    const schemas = [];
    for (const script of findAll(page.tree, node => node.tag === 'script' && node.get('type') === 'application/ld+json')) {
      try {
        const document = JSON.parse(script.children.join(''));
        const contexts = [document].flat().flatMap(item => [item?.['@context']].flat());
        check(contexts.some(value => /^https?:\/\/schema\.org\/?$/.test(typeof value === 'string' ? value : value?.['@vocab'] || '')), context, 'JSON-LD needs a schema.org context');
        schemaNodes(document, schemas);
      }
      catch (error) { check(false, context, 'invalid JSON-LD: ' + error.message); }
    }
    const byType = type => schemas.filter(node => schemaHasType(node, type));
    const breadcrumbs = byType('BreadcrumbList');
    check(breadcrumbs.length === 1, context, 'expected one BreadcrumbList schema');
    const crumbs = breadcrumbs[0]?.itemListElement;
    check(Array.isArray(crumbs) && crumbs.length >= (index ? 2 : 3), context, 'incomplete breadcrumb schema');
    if (Array.isArray(crumbs)) {
      for (const [position, crumb] of crumbs.entries()) {
        check(crumb.position === position + 1, context, 'breadcrumb positions must be sequential');
        check(Boolean((crumb.name || crumb.item?.name)?.trim()), context, 'breadcrumb name is empty');
        const url = schemaURL(crumb.item);
        if (url) await localFile(url, pathname, `${context} breadcrumb`);
        if (position === crumbs.length - 1 && url) check(url === canonicalURL, context, 'last breadcrumb must identify the current page');
      }
    }
    if (index) {
      const cards = findAll(page.tree, node => node.has('data-article-card'));
      check(cards.length === 12, context, `expected 12 article cards, found ${cards.length}`);
      const expectedURLs = new Set(entries.map(item => articleRoot(language) + content.get(`${language}:${item.number}`).slug + '/'));
      const cardURLs = new Set();
      for (const card of cards) {
        const links = card.tag === 'a' ? [card, ...findAll(card, node => node !== card && node.tag === 'a')] : findAll(card, node => node.tag === 'a');
        const targets = [...new Set(links.map(node => node.get('href')).filter(url => expectedURLs.has(url)))];
        check(targets.length === 1, context, 'each index card must link to exactly one localized article');
        targets.forEach(url => cardURLs.add(url));
        const cardEntry = entries.find(item => articleRoot(language) + content.get(`${language}:${item.number}`).slug + '/' === targets[0]);
        if (cardEntry) {
          const cardData = content.get(`${language}:${cardEntry.number}`);
          check(findAll(card, node => node.tag === 'img' && node.get('src') === '/articles/pics/' + cardEntry.image && node.has('alt')).length === 1, context, `card ${cardEntry.number} must show its configured image with an alt attribute`);
          check(normalizedText(textContent(card)).includes(normalizedText(cardData.title)), context, `card ${cardEntry.number} must include its localized article title`);
        }
      }
      check(cardURLs.size === 12, context, 'index cards do not cover all 12 articles once');
      const collections = byType('CollectionPage');
      check(collections.length === 1, context, 'expected one CollectionPage schema');
      if (collections[0]) {
        check(Boolean(collections[0].name?.trim()), context, 'CollectionPage name is empty');
        const url = schemaURL(collections[0]);
        check(typeof url === 'string' && url.split('#')[0] === canonicalURL, context, 'CollectionPage must identify its canonical URL');
      }
      const lists = byType('ItemList');
      check(lists.length === 1, context, 'expected one ItemList schema');
      const items = lists[0]?.itemListElement;
      check(Array.isArray(items) && items.length === 12, context, 'ItemList must include all 12 articles');
      if (Array.isArray(items)) {
        const urls = new Set();
        for (const [position, item] of items.entries()) {
          check(item.position === position + 1, context, 'ItemList positions must be sequential');
          const url = schemaURL(item.item) || item.url;
          check(typeof url === 'string' && expectedURLs.has(url.replace(ORIGIN, '')), context, 'ItemList has an incorrect or nonlocalized URL');
          urls.add(url);
        }
        check(urls.size === 12, context, 'ItemList article URLs must be unique');
      }
    } else {
      check(normalizedText(textContent(h1 || { children: [] })) === normalizedText(data.title), context, 'h1 differs from localized article title');
      const title = oneNode(page.tree, node => node.tag === 'title', context, 'title element');
      check(normalizedText(textContent(title || { children: [] })) === normalizedText(data.seo_title), context, 'SEO title differs from localized source');
      const description = oneNode(page.tree, node => node.tag === 'meta' && node.get('name')?.toLowerCase() === 'description', context, 'meta description');
      check(description?.get('content') === data.meta_description, context, 'meta description differs from localized source');
      const heroImages = findAll(page.tree, node => node.tag === 'img' && node.get('src') === '/articles/pics/' + entry.image);
      check(heroImages.length === 1 && Boolean(heroImages[0]?.get('alt')?.trim()), context, 'article must show its configured hero image with meaningful alt text');
      const heroFile = await localFile('/articles/pics/' + entry.image, pathname, context);
      if (heroFile && heroImages[0] && (await getImageInfo(heroFile)).hash !== catalog.placeholder_sha256) check(heroImages[0].get('alt') === data.image_alt, context, 'real editorial image alt must match the localized source');
      const prose = oneNode(page.tree, node => node.tag === 'article' && hasClass(node, 'journal-prose'), context, 'article prose');
      const rendered = normalizedText(textContent(prose || { children: [] }));
      check(rendered.split(' ').length >= 500, context, 'rendered article is too short to be a full article');
      const blocks = data.article_markdown.split(/\n\s*\n/).map(block => normalizedText(markdownText(block))).filter(Boolean);
      for (const [position, block] of blocks.entries()) check(rendered.includes(block), context, `localized source block ${position + 1} is absent or truncated: ${block.slice(0, 80)}…`);
      const related = findAll(page.tree, node => node.has('data-related-article'));
      check(related.length === 3, context, `expected three related article cards, found ${related.length}`);
      const expectedRelated = new Set((data.internal_links || []).slice(0, 3).map(link => articleRoot(language) + content.get(`${language}:${link.target_article}`)?.slug + '/'));
      const allowedRelated = new Set(entries.filter(item => item.number !== entry.number).map(item => articleRoot(language) + content.get(`${language}:${item.number}`).slug + '/'));
      const relatedURLs = new Set();
      for (const card of related) {
        const links = card.tag === 'a' ? [card, ...findAll(card, node => node !== card && node.tag === 'a')] : findAll(card, node => node.tag === 'a');
        const targets = [...new Set(links.map(node => node.get('href')).filter(url => allowedRelated.has(url)))];
        check(targets.length === 1 && targets[0] !== pathname, context, 'related card must link to a different article in the same language');
        targets.forEach(url => relatedURLs.add(url));
      }
      check(relatedURLs.size === 3, context, 'related article links must be unique');
      for (const requiredURL of expectedRelated) check(relatedURLs.has(requiredURL), context, `configured related article is absent: ${requiredURL}`);
      const articles = byType('Article');
      check(articles.length === 1, context, 'expected one Article schema');
      if (articles[0]) {
        const article = articles[0];
        check(article.headline === data.title, context, 'Article headline differs from localized content');
        check([language, HTML_LANG[language]].includes(article.inLanguage), context, 'Article inLanguage differs from page language');
        const articleURL = schemaURL(article.mainEntityOfPage) || schemaURL(article);
        check(typeof articleURL === 'string' && articleURL.split('#')[0] === canonicalURL, context, 'Article must identify its canonical page');
        for (const field of ['datePublished', 'dateModified']) {
          if (entry[field]) check(article[field] === entry[field], context, `Article ${field} differs from the explicitly configured date`);
          if (article[field]) check(/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(article[field]) && Number.isFinite(Date.parse(article[field])), context, `Article ${field} is not a valid date`);
        }
        const imagePath = '/articles/pics/' + entry.image;
        const imageFile = await localFile(imagePath, pathname, context);
        if (imageFile) {
          const info = await getImageInfo(imageFile);
          const images = article.image ? [article.image].flat().map(schemaURL).filter(Boolean) : [];
          if (info.hash !== catalog.placeholder_sha256) check(images.some(url => url === ORIGIN + imagePath || url === imagePath), context, 'Article schema is missing the actual editorial image');
          for (const image of images) await localFile(image, pathname, `${context} schema image`);
        }
      }
    }
  }

  for (const routes of groups) {
    for (const language of LANGUAGES) {
      for (const target of LANGUAGES) {
        const counterpart = alternateMaps.get(routes[target]);
        check(counterpart?.get(HTML_LANG[language]) === ORIGIN + routes[language], routes[target], `missing reciprocal hreflang to ${language}`);
      }
    }
  }

  try {
    const sitemap = parseHTML(await readFile(path.join(output, 'sitemap.xml'), 'utf8'));
    const locations = findAll(sitemap, node => node.tag === 'loc').map(node => textContent(node).trim());
    check(locations.length === 72, 'sitemap.xml', `expected 72 URLs, found ${locations.length}`);
    check(new Set(locations).size === locations.length, 'sitemap.xml', 'duplicate URLs');
    const expectedIndexed = new Set();
    for (const [pathname, page] of pages) {
      const noindex = findAll(page.tree, node => node.tag === 'meta' && node.get('name')?.toLowerCase() === 'robots').some(node => /\bnoindex\b/i.test(node.get('content') || ''));
      if (!noindex) expectedIndexed.add(ORIGIN + pathname);
    }
    for (const location of locations) {
      check(expectedIndexed.has(location), 'sitemap.xml', `unexpected or nonindexable URL ${location}`);
      await localFile(location, '/', 'sitemap.xml');
    }
    for (const location of expectedIndexed) check(locations.includes(location), 'sitemap.xml', `missing indexable page ${location}`);
  } catch (error) { check(false, 'sitemap.xml', 'cannot read/parse sitemap: ' + error.message); }
  finish();
  return { articlePages: expectedPages.length, localizedPages: generatedFiles.length, preservedCardPages: preservedCardFiles.length, sitemapURLs: 72, assertions };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyArticles({ output: process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'dist') })
    .then(result => console.log(`Verified ${result.articlePages} article pages, ${result.localizedPages} total localized pages, ${result.preservedCardPages} preserved card pages and ${result.sitemapURLs} sitemap URLs (${result.assertions} checks).`))
    .catch(error => { console.error('Article integration verification failed:\n' + error.message); process.exitCode = 1; });
}
