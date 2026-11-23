# Buyer-facing brand names

Japanese retains the source name. The other 10 supported languages use a shared English/romanized display label. Brand names are identities, so literal translations are avoided. Directory and brand landing pages retain the source name as a secondary label. Both source and English names are searchable; the international alphabet index uses the displayed label.

Product and supplier data, counts, raw SQL filter aliases and existing brand URLs remain unchanged. Display labels do not merge separate catalog identities. Product filters, cards, detail pages, cart, checkout, account orders and printed orders share the same resolver. Brand landing metadata and Product structured data follow the selected display language; canonical/hreflang paths remain stable. Japanese SMILY series descriptors have English display labels outside Japanese.

`src/config/brandNames.ts` is a curated display dictionary, not a registry of legally verified official English names. Where an established English name is unavailable, romanization is used. Unknown future brands retain their source name until reviewed. Ambiguous display readings should be confirmed with suppliers before being treated as official corporate names.

Current catalog audit: 150 raw brand values including the placeholder `-`; no unmapped Japanese labels in international display. Placeholder brands remain excluded from the directory. This change does not add or remove products.

Primary reference checks: Kazan https://www.kazansoap.com/company ; NISHIKIN https://nishikin-jp.com/ ; TAIYO BRUSH https://www.taiyo-brush.co.jp/ .

Validation: production build and focused ESLint passed; 16 unit tests and 8 browser tests passed. Browser coverage verifies English/Japanese search, the Korean Kao heading, original Japanese SQL filter values, Japanese source labels, navigation, mobile overflow, and SMILY series/slides.

The browser checks also exposed an existing auth/cache race: signed-out session restoration cleared catalog data without changing its query key, which could leave brand shops loading indefinitely. Cache-clearing signed-out transitions now increment the catalog version so mounted readers refetch. No authentication permission or price visibility rule changed.
