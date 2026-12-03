/* A small HTML tree for this static build. No browser, DOM library or npm dependency.
   Tags are balanced; comments and script/style raw text are preserved verbatim. */
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title']);

export function escapeAttribute(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function decodeAttribute(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
    if (entity[0] !== '#') return named[entity.toLowerCase()] ?? whole;
    const n = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

function tagEnd(source, start) {
  let quote = null;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    if (quote) { if (char === quote) quote = null; }
    else if (char === '"' || char === "'") quote = char;
    else if (char === '>') return i + 1;
  }
  throw new Error('Unterminated HTML tag near: ' + source.slice(start, start + 80));
}

export class Element {
  constructor(tag, opening) {
    this.tag = tag.toLowerCase();
    this.opening = opening;
    this.closing = '';
    this.children = [];
    this.attributes = new Map();
    this.dirty = false;
    this.selfClosing = /\/\s*>$/.test(opening);
    const body = opening.slice(1 + tag.length).replace(/\/?>$/, '');
    const attrs = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    for (const match of body.matchAll(attrs)) {
      const originalName = match[1];
      const name = originalName.toLowerCase();
      if (this.attributes.has(name)) throw new Error(`Duplicate ${name} attribute on <${this.tag}>`);
      const rawValue = match[2] ?? match[3] ?? match[4] ?? null;
      this.attributes.set(name, { originalName, rawValue, value: rawValue === null ? '' : decodeAttribute(rawValue), changed: false });
    }
  }
  get(name) { return this.attributes.get(name.toLowerCase())?.value; }
  has(name) { return this.attributes.has(name.toLowerCase()); }
  set(name, value) {
    name = name.toLowerCase();
    value = String(value);
    if (this.get(name) === value && this.has(name)) return;
    this.attributes.set(name, { originalName: name, rawValue: null, value, changed: true });
    this.dirty = true;
  }
  remove(name) { if (this.attributes.delete(name.toLowerCase())) this.dirty = true; }
}

export function parseHTML(source) {
  const document = { children: [] };
  const stack = [document];
  const append = value => stack.at(-1).children.push(value);
  let position = 0;
  while (position < source.length) {
    if (source[position] !== '<') {
      const next = source.indexOf('<', position);
      const end = next === -1 ? source.length : next;
      append(source.slice(position, end));
      position = end;
      continue;
    }
    if (source.startsWith('<!--', position)) {
      const next = source.indexOf('-->', position + 4);
      if (next === -1) throw new Error('Unterminated HTML comment');
      append(source.slice(position, next + 3));
      position = next + 3;
      continue;
    }
    if (/^<!|^<\?/.test(source.slice(position, position + 2))) {
      const end = tagEnd(source, position + 2);
      append(source.slice(position, end));
      position = end;
      continue;
    }
    const closing = /^<\/\s*([a-z][\w:-]*)\s*>/i.exec(source.slice(position));
    if (closing) {
      const tag = closing[1].toLowerCase();
      const index = stack.findLastIndex(node => node.tag === tag);
      if (index < 1) throw new Error(`Unexpected closing </${tag}>`);
      if (index !== stack.length - 1) {
        throw new Error(`Unclosed <${stack.at(-1).tag}> before </${tag}>`);
      }
      stack[index].closing = closing[0];
      stack.length = index;
      position += closing[0].length;
      continue;
    }
    const opening = /^<([a-z][\w:-]*)\b/i.exec(source.slice(position));
    if (!opening) { append('<'); position++; continue; }
    const end = tagEnd(source, position + opening[0].length);
    const node = new Element(opening[1], source.slice(position, end));
    append(node);
    position = end;
    if (VOID.has(node.tag) || node.selfClosing) continue;
    if (RAW.has(node.tag)) {
      const closePattern = new RegExp('</' + node.tag + '\\s*>', 'ig');
      closePattern.lastIndex = position;
      const match = closePattern.exec(source);
      if (!match) throw new Error(`Unterminated <${node.tag}>`);
      node.children.push(source.slice(position, match.index));
      node.closing = match[0];
      position = match.index + match[0].length;
    } else stack.push(node);
  }
  if (stack.length > 1) throw new Error('Unclosed HTML elements: ' + stack.slice(1).map(n => n.tag).join(', '));
  return document;
}

export function serialize(node) {
  if (typeof node === 'string') return node;
  if (!node.tag) return node.children.map(serialize).join('');
  let opening = node.opening;
  if (node.dirty) {
    const attrs = [...node.attributes.values()].map(attr => {
      if (!attr.changed && attr.rawValue === null) return ' ' + attr.originalName;
      // Untouched attribute values are already escaped in their original source.
      const value = attr.changed ? escapeAttribute(attr.value) : attr.rawValue.replaceAll('"', '&quot;');
      return ' ' + attr.originalName + '="' + value + '"';
    }).join('');
    opening = '<' + node.tag + attrs + (node.selfClosing ? ' />' : '>');
  }
  return opening + node.children.map(serialize).join('') + node.closing;
}

export function walk(node, visit, ancestors = []) {
  if (typeof node === 'string') return;
  if (node.tag) visit(node, ancestors);
  for (const child of node.children) walk(child, visit, node.tag ? [...ancestors, node] : ancestors);
}

export function findAll(node, predicate) {
  const result = [];
  walk(node, element => { if (predicate(element)) result.push(element); });
  return result;
}

export function one(node, predicate, description) {
  const found = findAll(node, predicate);
  if (found.length !== 1) throw new Error(`Expected one ${description}, found ${found.length}`);
  return found[0];
}

export function fragment(source) { return parseHTML(source).children; }
