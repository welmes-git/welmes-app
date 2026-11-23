import products from '../data/smily-method/search.json';
import {matchesSearch,searchRelevance} from './productSearch';
/** Public showcase products retain their existing detail links and never become orderable stock. */
export function searchShowcase(search:string,{category,brands}:{category?:string|null;brands?:string[]|null}={}) {
 if(!search.trim())return [];
 return products.filter(p=>matchesSearch(p,search)&&(!category||category==='All'||p.category===category)&&(!brands?.length||brands.includes(p.brand)))
 .sort((a,b)=>searchRelevance(b,search)-searchRelevance(a,search)||b.id-a.id);
}
