import fs from 'node:fs';
import OpenCC from 'opencc-js/cn2t';

const convert = OpenCC.Converter({ from: 'cn', to: 'tw' });
function convertTree(value) {
  if (typeof value === 'string') return convert(value);
  if (Array.isArray(value)) return value.map(convertTree);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, convertTree(child)]));
  return value;
}
const source = JSON.parse(fs.readFileSync(new URL('../src/locales/zh/translation.json', import.meta.url), 'utf8'));
const target = new URL('../src/locales/zh-TW/translation.json', import.meta.url);
const translated = convertTree(source);
// About is authored for Taiwan rather than mechanically converted from Simplified Chinese.
// Retain it when regenerating the rest of the existing storefront dictionary.
if (fs.existsSync(target)) {
  const current = JSON.parse(fs.readFileSync(target, 'utf8'));
  if (current.about) translated.about = current.about;
}
fs.writeFileSync(target, JSON.stringify(translated, null, 2) + '\n');
