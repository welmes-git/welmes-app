# Sitemap fetch diagnosis and hardening

- Search Console UI showed “가져올 수 없음”, unknown type, zero discovered pages for the root index. Direct submission of en child similarly appeared before processing.
- Google live URL inspection of https://www.welmes.business/sitemap-index.xml completed 2026-10-02 23:57 JST: crawling allowed Yes; page fetch Successful. This proves current access by Google inspection tool, not eventual sitemap ingestion or indexing.
- Search Console manual actions report: no issues detected.
- Root index and English child resubmitted through owner browser. Official read-only Sitemaps API returned isPending=true, warnings=0, errors=0 and no lastDownloaded for both. This means not processed yet; zero errors before processing is not proof processing succeeded. UI error status must not be reported as resolved yet.
- Root index HTTP200 application/xml, no redirects; apex redirects once to canonical www host. Robots allows public crawling and references root index.
- All 11 language children validated via Node HTTPS and XML parser: HTTP200 application/xml, valid XML, 152 unique canonical URLs each. Counts preserved. English cold generation ~6.3 seconds, warm files mostly under 600ms. No error observed in retrieved recent sitemap logs; all responseStatusCode 200, but logs not guaranteed to include every Google crawl.

## Deployed change

- server/crawl-files.mjs creates root index and robots independently of React renderer and DB.
- api/crawl.ts serves these exact crawl endpoints with GET/HEAD support, correct MIME, nosniff and CDN caching; invalid path404/method405.
- vercel.json explicitly routes /sitemap-index.xml and /robots.txt to the lightweight function; remaining routes and 11 child URLs preserved.
- server/runtime.mjs uses the same helper before loading its renderer, including local SSR preview.
- Production READY deployment dpl_C31Fsvm7EPtTimSfT13TpXUpFmq2, https://www.welmes.business.
- Focused tests2, API TypeScript/ESLint checks and production build passed; live root GET/HEAD HTTP200 and 11 children verified.

## Remaining external processing

Google must process the pending submissions. Cannot mark final Search Console “Success” until isPending=false with lastDownloaded/content/type and zero processing errors, or UI explicitly Success. Avoid repeatedly resubmitting or renaming URLs to hide error history. Do not request indexing of the XML file itself. No DNS/firewall security protections were weakened. No recurring monitor was created.

Official references:
- https://support.google.com/webmasters/answer/7451001?hl=en-GB
- https://developers.google.com/webmaster-tools/v1/sitemaps (isPending true = sitemap not processed)
