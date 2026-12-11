/* Check the built Tapibel pages, catalog coverage, assets and shared navigation.
   Run after npm run build. No external dependencies or network requests. */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML, findAll } from './html.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
const origin = 'https://materiahub.gr';
const languages = ['el', 'en', 'pt'];
const localeRoot = lang => lang === 'el' ? '/' : `/${lang}/`;
const htmlLang = lang => lang === 'pt' ? 'pt-PT' : lang;
const counts = { 'wall-to-wall-carpet': 37, 'carpet-tiles': 30 };
const catalog = JSON.parse(await readFile(path.join(root, 'tapibel-catalog.json'), 'utf8'));
const hasClass = (node, name) => (node.get('class') || '').split(/\s+/).includes(name);
const text = node => typeof node === 'string' ? node : node.children.map(text).join('');
const exactlyOne = (tree, predicate, context) => {
  const found = findAll(tree, predicate);
  assert.equal(found.length, 1, context);
  return found[0];
};

function dimensions(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const type = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (type === 'VP8X') return [bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1];
    if (type === 'VP8L') {
      const bits = bytes.readUInt32LE(start + 1);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    if (type === 'VP8 ') return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
    offset = start + size + size % 2;
  }
  throw new Error('Missing WebP image dimensions');
}

const imageInfo = new Map();
const productURLs = new Set();
for (const [category, expectedCount] of Object.entries(counts)) {
  const source = catalog.categories[category];
  assert.equal(source.source_url, `https://www.tapibel.be/${category}`);
  assert.equal(source.products.length, expectedCount, `${category}: complete collection list`);
  assert.equal(new Set(source.products.map(product => product.name)).size, expectedCount);
  const images = [[source.hero_image, source.hero_width, source.hero_height]];
  for (const product of source.products) {
    assert.equal(new URL(product.url).origin, 'https://www.tapibel.be');
    assert.ok(new URL(product.url).pathname.startsWith('/collections/'));
    productURLs.add(product.url);
    images.push([product.image, product.width, product.height], [product.hover_image, product.hover_width, product.hover_height]);
  }
  for (const [url, width, height] of images) {
    assert.match(url, /^\/tapibelimg\/[a-z\d-]+\.webp$/);
    if (imageInfo.has(url)) continue;
    const original = await readFile(path.join(root, url.slice(1)));
    const published = await readFile(path.join(output, url.slice(1)));
    assert.ok(original.equals(published), `${url}: copied to build without changes`);
    assert.deepEqual(dimensions(published), [width, height], `${url}: actual dimensions`);
    imageInfo.set(url, [width, height]);
  }

  for (const language of languages) {
    const pathname = localeRoot(language) + category + '.html';
    const html = await readFile(path.join(output, pathname.slice(1)), 'utf8');
    const tree = parseHTML(html);
    assert.equal(exactlyOne(tree, node => node.tag === 'html', pathname).get('lang'), htmlLang(language));
    exactlyOne(tree, node => node.tag === 'h1', `${pathname}: one H1`);
    const ids = findAll(tree, node => node.has('id')).map(node => node.get('id'));
    assert.equal(new Set(ids).size, ids.length, `${pathname}: unique IDs`);
    const canonical = exactlyOne(tree, node => node.tag === 'link' && node.get('rel') === 'canonical', pathname);
    assert.equal(canonical.get('href'), origin + pathname);
    assert.equal(findAll(tree, node => node.tag === 'link' && node.get('rel') === 'alternate' && node.has('hreflang')).length, 4);
    assert.ok(!findAll(tree, node => node.tag === 'meta' && node.get('name') === 'robots').some(node => /noindex/.test(node.get('content') || '')));
    const cards = findAll(tree, node => node.has('data-tapibel-product'));
    assert.equal(cards.length, expectedCount, `${pathname}: static product count`);
    assert.deepEqual(cards.map(node => node.get('data-product-name')), source.products.map(product => product.name));
    assert.deepEqual(cards.map(node => node.get('href')), source.products.map(product => product.url));
    for (let index = 0; index < cards.length; index++) {
      const card = cards[index];
      const product = source.products[index];
      assert.equal(card.tag, 'a');
      assert.equal(card.get('target'), '_blank');
      assert.match(card.get('rel'), /noopener/);
      const photos = findAll(card, node => node.tag === 'img');
      assert.deepEqual(photos.map(node => node.get('src')), [product.image, product.hover_image]);
      assert.equal(photos[1].get('alt'), '');
      assert.equal(photos[1].get('aria-hidden'), 'true');
    }
    const photos = findAll(tree, node => node.tag === 'img' && node.get('src')?.startsWith('/tapibelimg/'));
    assert.equal(photos.length, expectedCount * 2 + 1);
    for (const photo of photos) {
      assert.deepEqual([Number(photo.get('width')), Number(photo.get('height'))], imageInfo.get(photo.get('src')));
      assert.equal(photo.get('loading'), photo.get('src') === source.hero_image ? 'eager' : 'lazy');
      assert.ok(photo.has('alt'));
    }
    exactlyOne(tree, node => node.has('data-tapibel-search'), `${pathname}: search input`);
    const counter = exactlyOne(tree, node => node.has('data-tapibel-count'), `${pathname}: result count`);
    assert.equal(counter.get('aria-live'), 'polite');
    const empty = exactlyOne(tree, node => node.has('data-tapibel-empty'), `${pathname}: empty result`);
    assert.ok(empty.has('hidden'));
    const schema = JSON.parse(text(exactlyOne(tree, node => node.get('id') === 'materia-carpet-schema', `${pathname}: schema`)));
    assert.equal(schema['@type'], 'CollectionPage');
    assert.equal(schema.url, origin + pathname);
    assert.equal(schema.inLanguage, htmlLang(language));
    assert.equal(schema.mainEntity.numberOfItems, expectedCount);
    assert.deepEqual(schema.mainEntity.itemListElement.map(item => item.url), source.products.map(product => product.url));
    const credits = exactlyOne(tree, node => hasClass(node, 'tapibel-credit'), `${pathname}: attribution`);
    assert.ok(findAll(credits, node => node.tag === 'a').some(node => node.get('href') === source.source_url));
  }
}

assert.equal(imageInfo.size, 85, 'All unique listing images and banners included');
assert.equal(productURLs.size, 43, 'Distinct Tapibel product pages');
assert.equal((await readdir(path.join(output, 'tapibelimg'))).length, imageInfo.size, 'No unused image copies');

const rootPages = (await readdir(root)).filter(name => name.endsWith('.html') && name !== 'thank-you.html');
for (const language of languages) {
  const prefix = localeRoot(language);
  for (const file of rootPages) {
    const tree = parseHTML(await readFile(path.join(output, prefix.slice(1), file), 'utf8'));
    const header = exactlyOne(tree, node => node.get('id') === 'site-header', `${prefix}${file}: header`);
    const links = findAll(header, node => node.tag === 'a');
    assert.ok(!links.some(node => /#project$/.test(node.get('href') || '')), `${file}: Projects removed from header`);
    for (const category of Object.keys(counts)) {
      assert.equal(links.filter(node => !node.has('data-language') && node.get('href') === prefix + category + '.html').length, 2, `${file}: desktop and mobile carpet links`);
    }
    assert.equal(findAll(header, node => node.has('data-nav-dropdown')).length, 2);
    assert.equal(findAll(header, node => node.has('data-mobile-dropdown')).length, 2);
  }
}
console.log(`Verified 6 localized carpet pages, ${Object.values(counts).reduce((a,b) => a+b)} collection cards per language, ${productURLs.size} product destinations and ${imageInfo.size} local images.`);
