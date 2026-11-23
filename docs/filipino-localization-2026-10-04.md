# Filipino localization rollout

The `fil` locale is available at `/fil` and can be selected by visitors. The Filipino locale includes the English UI keys, including storefront, account, registration, login, checkout, support, and brand collection labels. Registration metadata and supported transactional email templates carry the buyer's Filipino language choice. Common commerce terms and brand/category names may remain in English where that is the clearest buyer-facing wording.

Filipino product pages do not expose Japanese source descriptions as if they were translated. Product SEO and sitemap inclusion remain gated by translated product content. The legal pages show a Filipino notice and link to support because the available Korean documents are still review drafts. Search routes, localized home/brand/buying-guide metadata, and locale route allowlists include `fil`.

## Product translation progress (live audit, 2026-10-05)

The catalogue contains 5,990 products (5,988 active). Filipino names are present for all 5,990 products; all populated names pass the Japanese-source number and unit checks. Filipino descriptions pass the complete source-section validation for 1,597 products. Another 4,370 of the 5,967 products with a non-empty source description remain incomplete; all 4,370 currently contain only Filipino shipping text. Filipino shipping text is present for 5,935 products. Twenty-three products have no source description to translate. The 22 manually locked recent product names received only the missing Filipino field; their existing locales and manual-lock flags were preserved.

Product name and description translation is being written directly in Filipino, without using a translation API. Each batch is checked for preserved numbers, units, SPF/PA values, ingredients, and Japanese characters before being applied. The latest audit found zero number/unit errors in populated product names and zero invalid core descriptions among descriptions containing an overview. Translation remains in progress; the counts above are a live-catalog snapshot, not a completion claim. Product search-index helper permissions were corrected so authorized admin translation updates can recalculate generated search columns.

Generated Supabase Auth confirmation/recovery templates are in `supabase/templates/`, and local email previews are in `docs/email-previews/`. Production Auth recovery configuration has not been changed as part of this local implementation.
