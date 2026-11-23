# NMN supplier descriptions: local translations

Products: 5988 (TTF NMN36000), 5989 (TTF NMN60000), 5990 (TTF NMN12000).

The supplier HTML supplied by the user is the Japanese source. Twelve directly
authored translations are stored in `src/content/nmn-locales`: English, Korean,
Simplified Chinese, Traditional Chinese (Taiwan), Spanish, French, German,
Vietnamese, Thai, Indonesian, Filipino and Russian. Traditional Chinese uses
Taiwan terminology. `src/content/nmnTranslations.ts` assembles each product's
copy with its own amounts, directions, ingredients and notices. Product model
names, quantities and the certificate number are preserved. The Japanese
NMN12000 manufacturing comparison heading was restored from the supplied HTML.

The description component follows the active website language and marks the
article with the actual language. The NMN36000 counterfeit notice retains its
supplier URL with a translated link label. The overrides remain restricted to
Vite development mode for local review. No database writes or deployment were
performed.

API-backed product-description translation was removed: the provider adapter,
translation worker, backfill worker and their npm commands. Tests specific to
those retired workers were removed; the manual translation, validation and
queue storage tools remain available. Refresh instructions now point to the
manual workflow. No translation API was called for these translations.

Validation: TypeScript and changed-file lint; 27 focused tests covering
translation coverage, schema, quantities, interpolation tokens, product-specific
ingredients and existing description validation/refresh behavior. All 39 local
product/language pages were checked for language, complete accordion structure,
certificate number, dose and unresolved placeholders. Mobile layout was also
checked in Korean, Traditional Chinese, Thai, Russian and German.
