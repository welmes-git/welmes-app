# WELMES Partners Benchmark

Research date: 2026-12-06. Sources are official public guides and help pages. The browser access host was unavailable in this workspace, so this review uses accessible public page text and the publicly indexed Coupang PDF guide. No partner account was signed into and no private platform interface was inspected.

> **Historical rate note:** The WELMES 200bps direct, proposed 100bps indirect and public 3% ceiling below are pre-Lifetime pilot assumptions, not current customer or partner guarantees. The approved Lifetime member-referral policy is 100bps on eligible purchases. Existing financial entries keep their snapshots. Before Lifetime activation, finance must review migration `20270117`, which sets the forward eligible product-rule boundary to 100bps too. No pilot rate or first-payout approval is recorded by this benchmark.

## Findings

| Service | Publicly verifiable workflow and experience | Attribution, commission and settlement evidence | WELMES decision |
|---|---|---|---|
| Olive Young Shopping Curator | The public guide explains onboarding, external channel link sharing, in-app tagged content, a performance dashboard, final settlement review and payout. It gives channel examples for video, social, blogs and short-form content. | Last eligible link within 24 hours, direct and indirect contribution, self-purchase exclusion, daily report refresh, final approval and monthly payout are described. The guide publishes Korea-specific thresholds and tax-document details. | Use clear channel registration, explicit ad disclosure, direct/indirect attribution concepts and separate estimated/final earnings. Keep indirect attribution off initially. Do not adopt Korea-specific commission, threshold, tax-document or payout timetable as a WELMES policy. |
| Coupang Partners | The official guide PDF shows a three-step registration, contact details, registration of every promotion site/app, later final review and correction/reapplication. Public guide pages show desktop web workflow examples. | The guide explains partner ID/link creation, approval requirements and payout account collection, with thresholds and caps specific to Coupang and Korea. Its 2025 guide also describes monthly settlement behavior. | Collect channel URLs at application, distinguish application and final review states, provide correction/resubmission, and defer payout identity details until settlement is eligible. Do not copy thresholds, caps or payment dates. |
| TikTok Shop Affiliate | Seller and creator guides describe open and targeted collaborations, product participation, creator links, affiliate order details and creator earnings. The official affiliate-link guide says links can be shared off-platform for eligible collaboration products. | Estimated and actual commission are distinguished. The formula uses revenue less refunds times rate, with post-delivery and return/dispute resolution before final payment. Seller settlement timing affects creator payment. | Separate estimated, confirmed, held and paid amounts. Recalculate after product refunds and wait for verified delivery/return and payment states. WELMES does not need creator marketplace matching or platform-native video publishing in the pilot. |
| Amazon Associates | Public help describes tagged Special Links, program policies and disclosure obligations. Associates reports include traffic, revenue, earnings, conversion and link types, with payment history and adjustments. | Qualifying purchases depend on program rules. Public documents exclude shipping, taxes, fees and other amounts from qualifying revenue and describe policy violations that can disqualify commissions. Exact session behavior varies by applicable program documents and was not assumed here. | Use opaque links, policy-based eligibility, a prominent disclosure, auditable report periods and payment history. Do not infer a universal Amazon attribution window or copy Amazon's legal language as WELMES terms. |
| Shopify Collabs | Creator help describes a discovery feed, brand/product pages, saving items to a library, copying product links and mobile navigation. Its app help documents Commissions and Performance areas. | Creators can see upcoming payout, commission status, payout history, sales over time, top sellers and top links, with date filtering. | Use a product-first marketplace, saved/reusable link workflow, payout states, top-link reporting and compact mobile navigation. Keep products searchable on the server and expose only approved WELMES catalog data. |

## Product and Policy Decisions

- Historical pilot defaults were 200 basis points direct commission and 100 basis points proposed indirect commission, with a 24-hour last eligible click, JPY and a proposed ¥1,000 payout minimum. They were not effective approved terms. Production currently has direct/indirect flags off, approved policies 0 and no affiliate ledger rows.
- Do not present the old public 3% ceiling as current. The current Lifetime share message is 1% on eligible purchases, subject to product-first attribution and program terms; it is not a guaranteed commission on every order.
- Product eligibility, legal/sales restrictions, campaign terms, product rules, partner terms and program defaults need an explicit precedence rule before any rates can be activated. Exclusion and legal restrictions take precedence. Campaign-specific rules must not override a product exclusion. Effective rate snapshots are required at order creation.
- The current UI uses the existing WELMES monochrome tokens, header/footer and typography conventions. The portal uses a desktop sidebar and wraps navigation into a compact grid at narrower widths.
- Affiliate disclosures are draft content and carry an explicit legal-review note. Images and product detail links must come from existing rights-cleared WELMES catalog projections.
- The migration and UI are fail-closed. Database program/application/link/attribution flags default false. `VITE_AFFILIATE_PORTAL_ENABLED` also defaults off. Approval alone does not enable wholesale access.

## Sources

- [Olive Young Shopping Curator guide](https://m.oliveyoung.co.kr/m/mtn/affiliate/guide)
- [Coupang Partners official guide PDF](https://partners.coupangcdn.com/partners-guide/partners-guide-20250714121952.pdf)
- [TikTok Shop standard affiliate commission](https://seller-us.tiktok.com/university/essay?knowledge_id=6077860360177451)
- [TikTok Shop affiliate link guide](https://seller-us.tiktok.com/university/essay?knowledge_id=4049972027557678)
- [Amazon Associates Operating Agreement](https://affiliate-program.amazon.com/help/operating/agreement)
- [Amazon Associates reports](https://affiliate-program.amazon.com/welcome/topic/reports)
- [Shopify Collabs creator app](https://help.shopify.com/en/manual/promoting-marketing/collabs/creators/app)
- [Shopify Collabs creator discovery](https://help.shopify.com/en/manual/promoting-marketing/collabs/merchants/recruiting-creators)
