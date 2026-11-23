import {createHash} from 'node:crypto';
// PostgreSQL jsonb text order: UTF-8 key length, then byte order.
export function jsonbText(value){
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(jsonbText).join(', ')+']';
 return '{'+Object.keys(value).sort((a,b)=>Buffer.byteLength(a)-Buffer.byteLength(b)||Buffer.compare(Buffer.from(a),Buffer.from(b))).map(k=>JSON.stringify(k)+': '+jsonbText(value[k])).join(', ')+'}';
}
export function seoSourceHash(p){return createHash('md5').update(jsonbText([p.name??null,p.name_i18n??null,p.description??null,p.description_i18n??null,p.brand??null,p.category??null,p.jan??null])).digest('hex');}
