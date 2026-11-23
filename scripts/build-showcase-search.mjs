// Refresh the compact public search projection after editing SMILY METHOD drafts.
// Wholesale costs and other internal fields are deliberately excluded.
import fs from 'node:fs';
const drafts=JSON.parse(fs.readFileSync(new URL('../src/data/smily-method/drafts.json',import.meta.url)));
const products=drafts.map(d=>({id:-d.number,jan:d.jan,name:d.name,nameEn:d.names.en,nameI18n:{...d.names,ja:d.name},brand:d.brand,category:d.number<=13?'Skincare':'Supplements',image:d.images[0],searchAliases:['SMILY METHOD','SmilyMethod','スマイリーメソッド','스마일리 메소드','스마일리 메서드'],tags:[],description:d.contents,path:`/brands/smily-method/products/${d.jan}`}));
fs.writeFileSync(new URL('../src/data/smily-method/search.json',import.meta.url),JSON.stringify(products,null,2)+'\n');
console.log(`Indexed ${products.length} showcase products`);
