# SMILY METHOD inventory and Taiwan locale rollout

- Owner instruction: set each of 22 SMILY METHOD product rows to active with stock 50. Applied to the production catalog.
- `products.stock` stores individual retail pieces. Current supplier case sizes are 14–192; 20 of 22 SKUs have at least one case in the configured 50 units. JAN 4580554982510 has 192 pieces per case and JAN 4580554982626 has 80, so both remain visible but one-case ordering is disabled until stock is adjusted. The per-product amount is owner-directed and has not been physically audited.
- Added `zh-TW` throughout buyer language routing, selector, recommendation strings, SSR language tag, SEO language alternates, robots/sitemaps, traffic attribution, and support language storage.
- UI copy is generated from Simplified Chinese using OpenCC's Taiwan conversion (`cn` → `tw`). Existing database Chinese product names and descriptions are converted at display time. The converter is a separate chunk loaded only on the Taiwanese locale.
- Product SEO eligibility remains dependent on individually available translations; this addition does not automatically index untranslated zh-TW product descriptions.
