import entries from '../config/searchTaxonomy.json' with {type:'json'};
const normalize=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').toLowerCase().replace(/([0-9])([a-z])/g,'$1 $2').replace(/([a-z])([0-9])/g,'$1 $2').replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').replace(/\s+/g,' ').trim();
const compiledEntries=entries.map(rule=>({...rule,category:rule.category?normalize(rule.category):null,terms:rule.terms.map(normalize)}));
/** Subtype aliases require evidence in a product name or explicit subtype, never a description comparison. */
export function taxonomyAliases(product:{category:string;subcategory?:string;name:string;nameEn?:string;nameI18n?:Record<string,string>}):string[] {
 const text=normalize([product.name,product.nameEn,...Object.values(product.nameI18n??{}),product.subcategory].join(' '));
 const category=normalize(product.category);
 return compiledEntries.filter(rule=>rule.category?rule.category===category:rule.terms.some(normalized=>{
  return /^[a-z0-9 ]+$/.test(normalized)?(` ${text} `).includes(` ${normalized} `):text.includes(normalized);
 })).flatMap(rule=>rule.aliases);
}

export function categoryTranslationKey(category:string):string|undefined {
 const rule=entries.find(entry=>entry.category===category);
 return rule?`categoryMenu.${rule.key}`:undefined;
}
