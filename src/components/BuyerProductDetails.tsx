import {Link} from 'react-router-dom';
import facts from '../data/buyerProductPilot.json';
import {matchingBuyerFact} from '../lib/buyerProductFacts';
import {productBuyerCopy} from '../content/productBuyerCopy';
import {localizedName} from '../lib/productName';
import {localePath} from '../lib/localeRouting';
import {productPath} from '../lib/productUrl';
import {brandDisplayName} from '../lib/brandDisplay';
import type {Product} from '../store/useStore';

export default function BuyerProductDetails({product,locale}:{product:Product;locale:string}){
 if(product.status!=='active')return null;
 const fact=matchingBuyerFact(product,facts),copy=productBuyerCopy[locale]||productBuyerCopy.en;
 const name=localizedName(product,locale),jan=/^\d{8,14}$/.test(product.jan||'')?product.jan:null;
 return <section id="wholesale-specifications" lang={locale} className="not-prose mb-10 scroll-mt-28 rounded-sm border border-line p-5 sm:p-7">
  <h2 className="font-serif text-2xl">{copy[0]}</h2>
  <p className="mt-3 text-sm leading-7 text-ink-700">{copy[1]}</p>
  <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
   {fact&&<div><dt className="text-xs text-ink-500">{copy[2]}</dt><dd className="mt-1 font-medium">{fact.pack}</dd></div>}
   {jan&&<div><dt className="text-xs text-ink-500">{copy[3]}</dt><dd className="mt-1 font-medium tabular-nums">{jan}</dd></div>}
   {fact?<div><dt className="text-xs text-ink-500">{copy[4]}</dt><dd className="mt-1 font-medium">{fact.caseUnits} {copy[5]}</dd></div>:<div><dt className="text-xs text-ink-500">{copy[11]}</dt><dd className="mt-1 font-medium">{brandDisplayName(product.brand,locale)}</dd></div>}
  </dl>
  <p className="mt-5 text-xs leading-6 text-ink-500">{copy[6]}</p>
  <div className="mt-5 flex flex-wrap gap-5 text-sm">
   <Link className="underline" to={`/support?product=${product.id}&name=${encodeURIComponent(name)}`}>{copy[7]}</Link>
   <Link className="underline" to="/buying-guide">{copy[8]}</Link>
   {fact&&['Skincare','Mask Pack'].includes(fact.category)&&<Link className="underline" to="/wholesale/skincare">{copy[9]}</Link>}
   {locale!=='ja'&&<a className="underline" href={localePath(productPath(product),'ja')}>{copy[10]}</a>}
  </div>
 </section>;
}

export function SkincarePilotReferences(){
 const references=facts.filter(fact=>[5975,5979,5980,5981,5982,5983,5984].includes(fact.id));
 return <section className="mt-12" id="compare-product-packs">
  <h2 className="font-serif text-2xl">Compare exact skincare product packs</h2>
  <p className="mt-4 max-w-3xl text-sm leading-7 text-ink-700">These product references show how pack formats differ. Follow the product link to review its details; ask WELMES to confirm current order options and shipping for your buying list.</p>
  <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-y border-line bg-sunken"><tr><th className="p-3 font-medium">Product</th><th className="p-3 font-medium">Product pack</th><th className="p-3 font-medium">JAN</th></tr></thead><tbody>{references.map(fact=><tr key={fact.id} className="border-b border-line"><td className="min-w-48 p-3"><Link to={fact.path} className="underline">{fact.brand} {fact.nameEn}</Link></td><td className="min-w-36 p-3">{fact.pack}</td><td className="p-3 tabular-nums">{fact.jan}</td></tr>)}</tbody></table></div>
 </section>;
}
