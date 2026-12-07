// Crawl entry files must remain available even if the React renderer or DB fails.
export const CRAWL_LANGUAGES=['en','ja','zh','zh-TW','ko','es','fr','de','vi','th','id','fil','ru'];
const WHOLESALE_CATEGORIES=['skincare','haircare','makeup','bodycare','fragrance','beauty-tools','oral-care','health-food'];
export function crawlFile(path,origin='https://www.welmes.business'){
 if(!['/robots.txt','/sitemap-index.xml','/llms.txt'].includes(path))return null;
 const site=new URL(origin);
 const base=['welmes.com','www.welmes.com'].includes(site.hostname)?'https://www.welmes.business':site.origin;
 const headers={'x-content-type-options':'nosniff','cache-control':'public, max-age=0, s-maxage=3600'};
 if(path==='/llms.txt'){
  const text=[
   '# WELMES',
   '',
   '> WELMES is a B2B platform operated by Welmes株式会社 for business buyers browsing Japanese products.',
   '',
   'Wholesale prices and order options require an approved business account. Product previews, reference prices and brand introductions are not wholesale quotations or guarantees of stock, shipping eligibility or authorization to distribute a brand.',
   '',
   '## Public buyer resources',
   `- [Japanese beauty wholesale](${base}/wholesale): Product categories and business buying guidance.`,
   ...WHOLESALE_CATEGORIES.map(category=>`- [${category.replaceAll('-',' ')} wholesale](${base}/wholesale/${category})`),
   `- [Buying guide](${base}/buying-guide): Registration, membership review, pricing access and order conditions.`,
   `- [WELMES Partners](${base}/partners): Affiliate program overview and application information.`,
   `- [Brands](${base}/brands): Public brand collections.`,
   `- [Catalogue](${base}/products): Product browsing; prices and ordering are subject to account approval.`,
   `- [Contact and buyer support](${base}/support)`,
   `- [Terms](${base}/terms)`,
   `- [Privacy](${base}/privacy)`,
   '',
   '## Language editions',
   ...CRAWL_LANGUAGES.filter(language=>language!=='en').map(language=>`- [Buying guide (${language})](${base}/${language}/buying-guide)`),
   '',
  ].join('\n');
  return new Response(text,{headers:{...headers,'content-type':'text/plain; charset=utf-8'}});
 }
 if(path==='/sitemap-index.xml'){
  const xml=`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${CRAWL_LANGUAGES.map(l=>`<sitemap><loc>${base}/sitemaps/${l}.xml</loc></sitemap>`).join('')}</sitemapindex>`;
  return new Response(xml,{headers:{...headers,'content-type':'application/xml; charset=utf-8'}});
 }
 const privatePaths=['admin','account','checkout','order/','wishlist','pending','reset-password','partners/apply','partners/dashboard','partners/products','partners/links','partners/earnings','partners/analytics','partners/payouts','partners/resources'];
 const rules=['User-agent: *','Allow: /',...privatePaths.map(p=>`Disallow: /${p}`),...CRAWL_LANGUAGES.filter(l=>l!=='en').flatMap(l=>privatePaths.map(p=>`Disallow: /${l}/${p}`)),`Sitemap: ${base}/sitemap-index.xml`,''];
 return new Response(rules.join('\n'),{headers:{...headers,'content-type':'text/plain; charset=utf-8'}});
}
