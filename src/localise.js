import { parse, parseFragment, serialize } from 'parse5';
import template from './content/portada.html?raw';
import translations from './content/translations.json';

const languageNames = { es: 'Castellano', ca: 'Català', en: 'English' };
const localisableAttributes = new Set([
  'aria-label', 'alt', 'title', 'content', 'data-copied', 'data-copy-error'
]);

function translate(value, language) {
  const phrase = value.trim();
  if (!phrase || language === 'es') return value;
  const translation = translations[phrase]?.[language];
  if (translation !== undefined) return value.replace(phrase, () => translation);

  const profile = /^(ResearchGate|Google Scholar|Web personal|Fuente de la fotografía) de (.+)$/.exec(phrase);
  if (!profile) return value;
  const label = translations[profile[1]]?.[language] ?? profile[1];
  return language === 'ca' ? label + ' · ' + profile[2] : profile[2] + ' · ' + label;
}

export function renderPage(language) {
  const root = language === 'es' ? './' : '../';
  const page = parse(template);
  function visit(node) {
    if (node.tagName === 'script') return;
    if (node.tagName === 'style') {
      for (const child of node.childNodes) child.value = child.value.replaceAll("url('./", "url('" + root);
      return;
    }
    if (node.nodeName === '#text') node.value = translate(node.value, language);
    for (const attr of node.attrs ?? []) {
      if (localisableAttributes.has(attr.name)) attr.value = translate(attr.value, language);
      if (node.tagName === 'html' && attr.name === 'lang') attr.value = language;
      if (['href', 'src', 'poster'].includes(attr.name) && attr.value.startsWith('./')) {
        attr.value = root + attr.value.slice(2);
      }
    }
    const target = node.attrs?.find(attr => attr.name === 'hreflang')?.value;
    if (target && node.tagName === 'a') {
      node.attrs.push({ name: 'aria-label', value: languageNames[target] });
      node.attrs.push({ name: 'title', value: languageNames[target] });
      if (target === language) node.attrs.push({ name: 'aria-current', value: 'page' });
    }
    for (const child of node.childNodes ?? []) visit(child);
    if (node.tagName === 'head') {
      for (const target of Object.keys(languageNames)) {
        const path = target === 'es' ? root : root + target + '/';
        const tag = parseFragment('<link rel="alternate" hreflang="' + target + '" href="' + path + '">');
        node.childNodes.push(...tag.childNodes);
      }
    }
  }
  visit(page);
  return serialize(page);
}
