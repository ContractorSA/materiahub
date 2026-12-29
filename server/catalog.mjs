// Public site content only. Rebuilt on deployment and cached per language.
// No visitor can supply a file name, a page to fetch or a piece of evidence.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseHTML, findAll, walk, fragment } from '../tools/html.mjs';
import '../ui.js';

const locales = ['el', 'en', 'pt'];
export async function loadCatalog(root, language) {
  if (!locales.includes(language)) throw new Error('Unsupported language');
  // Local development and builders that trace functions before the static
  // build can also read the original versioned files, without any HTTP crawl.
  if (process.env.VERCEL === '1') {
    try {
      return JSON.parse(await readFile(join(root, 'server', 'generated', language + '.json'), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return createCatalog(root, language);
}
const spaces = value => value.replace(/\s+/g, ' ').trim();
const byClass = (node, name) => findAll(node, el => el.get('class')?.split(/\s+/).includes(name));
const byId = (node, id) => findAll(node, el => el.get('id') === id)[0];
const firstImage = node => findAll(node, el => el.tag === 'img')[0]?.get('src')?.replace('/technodeck-main.webp','/tecnodeck-main.webp') ||
  node.get('style')?.match(/url\(['"]?([^'")]+)['"]?\)/)?.[1];

function text(node) {
  if (!node) return '';
  if (typeof node === 'string') {
    return node.replace(/<!--[\s\S]*?-->/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ');
  }
  if (['style','script','form','noscript','button'].includes(node.tag)) return '';
  return node.get?.('data-count') || spaces(node.children.map(text).join(' '));
}

const floors = {
  '01': ['lvt', 'LVT · Allura', 'luxury vinyl tiles PVC click puzzle', 'βινυλικά δάπεδα πολυτελείας', 'vinyl floors', 'pavimento vinílico'],
  '02': ['acoustic', 'Acoustic Flooring', 'Sarlon Modul up Allura Decibel impact sound noise', 'ακουστική κτυπογενής ήχος βήματα', 'impact noise', 'ruído de impacto'],
  '03': ['flotex', 'Flotex', 'flocked textile', 'υφασμάτινο δάπεδο εύκολη συντήρηση', 'textile floor easy maintenance', 'pavimento têxtil manutenção simples'],
  '04': ['entrance', 'Entrance Flooring', 'Coral Nuway', 'είσοδος υγρασία βρωμιά', 'entrance dirt moisture', 'entrada sujidade humidade'],
  '05': ['carpet', 'Tessera', 'carpet tiles', 'μοκέτα σε πλακίδια', 'modular carpet tiles', 'placas de alcatifa'],
  '06': ['linoleum', 'Linoleum · Marmoleum', 'loose lay natural', 'φυσικά υλικά', 'natural materials', 'materiais naturais'],
  '07': ['safety', 'Safety Flooring', 'Surestep Safestep wetroom', 'αντιολισθητικό ασφάλεια ολίσθηση υγροί χώροι', 'slip resistant wet areas', 'antiderrapante zonas húmidas'],
  '08': ['custom', 'Custom & Bespoke', 'logo design branding', 'εξατομικευμένο σχέδιο λογότυπο', 'custom graphics', 'logótipo personalizado'],
  '09': ['rail', 'Rail Floor Coverings', 'railway trains', 'τρένα σιδηροδρομικά', 'trains', 'comboios']
};

// Short, non-numeric summaries of the existing guided product descriptions.
// Search aliases are never used as technical evidence.
const descriptions = {
  lvt: ['Για επαγγελματικούς χώρους, με επιλογές τοποθέτησης με κόλλα, loose lay ή click και ακουστικές εκδόσεις.', 'Commercial LVT with glued, loose lay, click and acoustic options.', 'LVT comercial com opções coladas, loose lay, click e acústicas.'],
  acoustic: ['Ακουστικές λύσεις για περιορισμό του θορύβου από βήματα, όπως Sarlon και Allura Decibel.', 'Impact sound reduction options include Sarlon and Allura Decibel.', 'Opções para reduzir o ruído de impacto, incluindo Sarlon e Allura Decibel.'],
  flotex: ['Υφασμάτινο δάπεδο με άνεση, αντοχή, εύκολη συντήρηση και δυνατότητα εξατομικευμένου σχεδίου.', 'Flocked textile floor combining comfort, durability, easy maintenance and custom designs.', 'Pavimento têxtil flocado com conforto, resistência, manutenção simples e opções de personalização.'],
  entrance: ['Coral και Nuway για συγκράτηση υγρασίας και ρύπων στην είσοδο.', 'Coral and Nuway help intercept dirt and moisture at entrances.', 'Coral e Nuway ajudam a reter humidade e sujidade à entrada.'],
  carpet: ['Αρθρωτή μοκέτα για επαγγελματικούς χώρους με έμφαση στην άνεση, την ακουστική και τη συντήρηση.', 'Modular carpet for commercial spaces with a focus on comfort, acoustics and maintenance.', 'Alcatifa modular para espaços comerciais, com foco no conforto, acústica e manutenção.'],
  linoleum: ['Η σειρά Marmoleum περιλαμβάνει και ακουστικές εκδόσεις.', 'Marmoleum includes acoustic options.', 'A gama Marmoleum inclui versões acústicas.'],
  safety: ['Αντιολισθητικές λύσεις Surestep και Safestep. Ειδικές λύσεις Wetroom για υγρούς χώρους.', 'Surestep and Safestep slip-resistant ranges and Wetroom options for wet areas.', 'Gamas antiderrapantes Surestep e Safestep e soluções Wetroom para zonas húmidas.'],
  custom: ['Εξατομικευμένα γραφικά και λογότυπα στο δάπεδο.', 'Custom graphics and logos for floors.', 'Grafismos e logótipos personalizados para pavimentos.']
};

function paragraphs(markdown) {
  const clean = markdown.replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+|[*_\x60]/g, '').split(/\n\s*\n/);
  const items = [];
  let heading = '';
  for (const raw of clean) {
    if (/^#+ /.test(raw.trim())) { heading = spaces(raw.replace(/^#+ /, '')); continue; }
    const paragraph = spaces(raw);
    if (!paragraph) continue;
    const prefix = heading ? heading.slice(0, 100) + ' — ' : '';
    for (let start = 0; start < paragraph.length; start += 480) {
      items.push(prefix + paragraph.slice(start, start + 480));
    }
  }
  return items;
}

export async function createCatalog(root, language) {
  const locale = locales.indexOf(language);
  if (locale < 0) throw new Error('Unsupported language');
  const label = (...values) => values[locale];
  const base = language === 'el' ? '/' : '/' + language + '/';
  const read = file => readFile(join(root, file), 'utf8');
  const json = async file => JSON.parse(await read(file));
  async function page(name) {
    const [source, translations] = await Promise.all([read(name + '.html'), json('translations/' + name + '.json')]);
    const tree = parseHTML(source);
    walk(tree, node => {
      if (node.has('data-i18n-aria-label')) node.set('aria-label', translations[language][node.get('data-i18n-aria-label')]);
      if (node.has('data-i18n')) node.children = fragment(translations[language][node.get('data-i18n')]);
    });
    return tree;
  }

  const documents = [];
  function add(id, group, title, url, image, copy, tags = '', names = []) {
    const chunks = (Array.isArray(copy) ? copy : [copy]).map(spaces).filter(Boolean);
    if (!title || !chunks.length || !url || documents.some(item => item.id === id)) {
      throw new Error('Invalid chat source ' + id);
    }
    documents.push({ id, group, title, url, image, chunks, tags, names });
  }
  const [home, floor, arch, marine, pods, visualizer, carpets, articles] = await Promise.all([
    page('index'), page('solutions'), page('designers'), page('marine-hospitality-floor'),
    page('pods'), page('floorvisualizer'), json('tapibel-catalog.json'), json('articles/catalog.json')
  ]);

  for (const [group, tree] of [['floor', floor], ['arch', arch], ['marine', marine]]) {
    for (const card of byClass(tree, 'material-card')) {
      const caption = text(byClass(card, 'material-caption')[0]);
      const name = text(byClass(card, 'material-title')[0]).replace(caption, '').trim();
      const company = text(byClass(card, 'material-company')[0]).replace(/materia partner|parceiro materia/i, '').trim();
      const code = card.get('class').split(' ')[1].slice('material-'.length);
      let id = group + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      let title = [company, name].filter(Boolean).join(' ');
      const description = card.get('aria-label')?.split(' — ')[1]?.split(' (')[0];
      let copy = caption || description || name;
      let tags = '';
      let names = [name];
      if (group === 'floor' && floors[code]) {
        const [key, family, hints, ...local] = floors[code];
        id = key;
        title = 'Forbo · ' + family;
        tags = hints + ' ' + label(...local);
        names = [key, ...family.split(' · '), ...hints.split(' ').filter(x => /^[A-Z]/.test(x))];
        copy = name + (descriptions[key] ? '. ' + label(...descriptions[key]) : '');
      } else if (name === text(byId(arch, 'pick-title'))) {
        copy = text(byId(arch, 'pick-copy')) + ' ' + byClass(arch,'arch-pick__specs').flatMap(
          list => findAll(list, n => n.tag === 'li').map(text)).join(' · ');
        tags = 'twistinet woven vinyl υφαντό βινύλιο vinil tecido';
      }
      add(id, group, title, card.get('href'), firstImage(card), copy, tags, names);
    }
  }
  const header = parseHTML(globalThis.MateriaUI.header(language));
  const raised = findAll(header, node => node.tag === 'a' && node.get('href')?.endsWith('.pdf'))[0];
  if (raised) add('raised', 'floor', text(raised), raised.get('href'), '', text(raised) + ' · Apptec PDF', 'apptec raised floors υπερυψωμένα sobrelevados');

  const collections = new Map();
  for (const [slug, category] of Object.entries(carpets.categories)) {
    const tree = await page(slug);
    const heading = text(byId(tree, 'tapibel-title')).replace(/\.$/, '');
    const paragraphs = ['tapibel-intro','tapibel-benefits'].flatMap(section =>
      findAll(byClass(tree, section)[0], el => el.tag === 'p').map(text));
    add(slug, 'carpets', 'Tapibel · ' + heading, base + slug + '.html', category.hero_image,
      [text(byClass(tree, 'tapibel-hero')[0]), ...paragraphs], category.title, [category.title]);
    for (const { name, url, image } of category.products) {
      if (!collections.has(url)) collections.set(url, { name, url, image, formats: [] });
      collections.get(url).formats.push(heading);
    }
  }
  for (const { name, url, image, formats } of collections.values()) {
    const fullName = name.split(' | ')[0];
    add('tapibel-' + url.split('/').filter(Boolean).at(-1), 'collection', 'Tapibel · ' + fullName,
      url, image, fullName + ' — ' + formats.join(' / '), '', [fullName]);
  }

  for (const pod of byClass(pods, 'pod-section')) {
    const id = pod.get('id');
    const name = text(findAll(pod, n => n.tag === 'h2')[0]);
    add(id, 'pod', 'HUSH · ' + name, base + 'pods.html#' + id, firstImage(pod), text(pod), 'Mitera Group acoustic pods', [name]);
  }
  add('pods', 'service', 'HUSH · Acoustic Pods', base + 'pods.html', firstImage(byId(pods,'pod-one')),
    ['pods-intro','pods-preowned','pods-features'].map(className => text(byClass(pods,className)[0])), 'Mitera Group HUSH phone booths');
  add('visualizer','service','Floor Visualizer', base + 'floorvisualizer.html','/images/hero.jpg',
    text(byClass(visualizer,'visualizer-hero')[0]) + ' ' + text(byClass(visualizer,'visualizer-section')[0]), 'visualisation visualization φωτογραφία προσομοίωση');
  const controller = (await json('translations/privacy-policy.json'))[language]['section.controller.p1'];
  const address = text({ children:fragment(controller) });
  for (const [id, title, image] of [
    ['about', label('Η εταιρεία','About us','A empresa'), 'architect'],
    ['support', label('Υποστήριξη έργου','Project support','Apoio ao projeto'), 'support'],
    ['sustainability', label('Βιωσιμότητα','Sustainability','Sustentabilidade'), 'sustainability'],
    ['project', 'ΡΕΝΤΗΣ · RENTIS', 'featured'],
    ['contact', label('Επικοινωνία','Contact us','Contactos'), 'contact']
  ]) {
    add(id, 'service', 'Materia Hub · ' + title, base + '#' + id, '/images/' + image + '.webp',
      text(byId(home, id)) + (id === 'contact' ? ' ' + address : ''));
  }
  add('forbo', 'service', 'Forbo Flooring Systems', base + 'solutions.html', '/images/solution-luxury-vinyl.webp',
    [text(byClass(home,'partner')[0]), text(byClass(floor,'architecture-section')[0])]);
  add('materials', 'service', 'Arch Materia', base + 'designers.html', '/images/designers/sibu.webp',
    text(byClass(arch,'architecture-section')[0]).slice(0, 620));
  add('marine', 'service', 'Marine / Hospitality Floor', base + 'marine-hospitality-floor.html', firstImage(byClass(marine,'material-card')[0]),
    text(byClass(marine,'architecture-section')[0]));
  // Guidance from editorial content is kept separate from product specifications.
  for (const item of articles.articles) {
    const article = await json('articles/content/' + language + '/' + String(item.number).padStart(2, '0') + '.json');
    add('article-' + item.number, 'article', article.title, '/articles' + base + article.slug + '/',
      '/articles/pics/' + item.image, [article.meta_description, ...paragraphs(article.article_markdown)],
      [article.primary_keyword, ...article.secondary_keywords].join(' '));
  }
  return documents;
}

