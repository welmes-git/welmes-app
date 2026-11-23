/** Buyer questions grounded in the existing catalogue and actual account/support flow. */
const commonFaq: [string, string][] = [
  ['Can I ask about products before registering?', 'Yes. You can send WELMES a product or shipping enquiry with your contact email before creating an account. Business approval is required to view wholesale prices and place orders.'],
  ['Can you confirm delivery to my country?', 'Send the destination country, exact products and quantities in your enquiry. WELMES can review the applicable availability, shipping options, costs and schedule before you place an order. A catalogue listing does not confirm delivery to every destination.'],
  ['What information should I include in a wholesale enquiry?', 'Include product links or JAN barcodes, the exact size and variant, the quantity you want, your destination country and any delivery deadline. This helps distinguish retail packs, case packs and available order sets.'],
];
const categories = {
  'oral-care': {
    title:'Japanese oral care wholesale for retailers',
    metaTitle:'Japanese Oral Care Wholesale for Retailers | WELMES',
    description:'Compare Japanese toothbrushes and toothpaste by model, firmness and pack count. Ask WELMES about wholesale supply and destination shipping.',
    intro:'Prepare an oral-care assortment using exact product models, toothbrush head sizes, bristle firmness and retail pack counts. Compare the JAN and individual product details, then ask WELMES to review your quantities and destination before ordering.',
    groups:[['Toothbrushes, toothpaste and oral care','Oral Care']],
    guidance:'An adult toothbrush, a child model and a different bristle firmness are separate product variants. Match the JAN and exact model before comparing packs or case quantities.',
  },
  'health-food': {
    title:'Japanese health food wholesale enquiries',
    metaTitle:'Japanese Health Food Wholesale Enquiries | WELMES',
    description:'Compare Japanese health food by exact product, ingredients and pack size. Ask WELMES about wholesale availability and shipping to your destination.',
    intro:'Build a buying list of exact health-food references, labelled quantities and pack formats. Review the product-specific ingredients and allergens, and ask WELMES about your destination and required quantities before committing to an order.',
    groups:[['Health-food products','Health Food']],
    guidance:'A catalogue listing does not establish import or resale eligibility in every country. Review the exact item, ingredients, label and destination requirements. Case packaging does not establish a minimum order or health effect.',
  },
  skincare: {
    title: 'Japanese skincare wholesale for retailers',
    metaTitle: 'Japanese Skincare Wholesale for Retailers | WELMES',
    description: 'Explore Japanese skincare for your shop. Compare creams, lotions and masks by size and JAN, then ask WELMES about wholesale availability and shipping.',
    intro: 'Build a Japanese skincare buying list for your shop with exact product references. Compare creams, lotions, serums and facial-mask pack formats, then ask WELMES to check the products and destination you need. Browse first; approved business accounts can view wholesale prices and available order sets.',
    groups: [['Creams and lotions', 'Skincare'], ['Facial and eye masks', 'Mask Pack'], ['Cleansers', 'Cleansing']],
    guidance: 'A five-sheet facial-mask pack, a 24-sheet pack and a shipping case are different quantities. Match the JAN, pack format and available order set before comparing unit costs.',
  },
  haircare: {
    title: 'Japanese haircare wholesale for shops and salons',
    metaTitle: 'Japanese Haircare Wholesale for Shops & Salons | WELMES',
    description: 'Explore Japanese shampoos, treatments and styling products for shops and salons. Compare bottles and refills, and ask WELMES about supply and shipping.',
    intro: 'Find Japanese haircare for your shop or salon by comparing the exact product line, size and format. Build a list of shampoos, treatments and styling products, distinguish bottles from refills, and ask WELMES about the quantities and destination you need before ordering.',
    groups: [['Shampoo, treatment and styling', 'Hair Care']],
    guidance: 'Similar branding does not confirm a matching shampoo and treatment. Check the series, variant and volume on each product. A salon-size refill and a retail bottle should be compared separately.',
  },
  makeup: {
    title: 'Japanese makeup wholesale for retail assortments',
    metaTitle: 'Japanese Makeup Wholesale for Retailers | WELMES',
    description: 'Build a Japanese makeup buying list with exact shades, sizes and JAN codes. Ask WELMES about product availability, order sets and destination shipping.',
    intro: 'Compare Japanese makeup by product format, shade code and size for your retail assortment. Keep each variant as a separate buying-list item so WELMES can review the exact references, quantities and delivery destination in your enquiry.',
    groups: [['Makeup and colour cosmetics', 'Makeup']],
    guidance: 'A shared product name or photograph can cover multiple shades. Include the shade or model code and JAN for every requested item; do not infer a variant from the image alone.',
  },
  bodycare: {
    title: 'Japanese body care wholesale for retailers',
    metaTitle: 'Japanese Body Care Wholesale for Retailers | WELMES',
    description: 'Compare Japanese body-care products by format, volume and refill type. Request availability and shipping information for your wholesale buying list.',
    intro: 'Plan your Japanese body-care assortment by comparing formats, volumes and refill types. Add the exact product references and quantities to your buying list, then ask WELMES to review availability and shipping for your destination.',
    groups: [['Body-care products', 'Body Care']],
    guidance: 'Keep pump bottles, refills, fragrances and multi-packs separate in your enquiry. Check the individual product description for ingredients and directions instead of assuming an entire line has the same specifications.',
  },
  fragrance: {
    title: 'Japanese fragrance wholesale enquiries',
    metaTitle: 'Japanese Fragrance Wholesale Enquiries | WELMES',
    description: 'Compare fragrance names, formats and volumes in the WELMES catalogue. Ask about availability and destination shipping before placing a wholesale order.',
    intro: 'Prepare a fragrance buying list with the exact fragrance name, format and volume. Ask WELMES to confirm product availability and applicable shipping conditions for your destination before committing to an order.',
    groups: [['Fragrance products', 'Fragrance']],
    guidance: 'Product availability and delivery conditions need to be checked for the specific item and destination. Include the exact format and volume in your enquiry rather than assuming all fragrances can use the same delivery option.',
  },
  'beauty-tools': {
    title: 'Japanese beauty tools wholesale for retailers',
    metaTitle: 'Japanese Beauty Tools Wholesale for Retailers | WELMES',
    description: 'Source Japanese beauty tools by exact model, size and pack count. Ask WELMES about wholesale order options, availability and destination shipping.',
    intro: 'Build a Japanese beauty-tool assortment using exact model numbers, dimensions and pack counts. Compare the product descriptions and ask WELMES about the order options, quantities and destination you need.',
    groups: [['Beauty tools and accessories', 'Beauty Tools']],
    guidance: 'Compare model code, dimensions, included pieces and replacement parts. A similar-looking tool is not necessarily the same specification or order item.',
  },
};
export function wholesaleBuyerIntent(slug?: string) {
  const details = slug ? categories[slug as keyof typeof categories] : {
    title: 'Japanese beauty, personal care and health wholesale',
    metaTitle: 'Japanese Beauty, Personal Care & Health Wholesale | WELMES',
    description: 'Explore Japanese beauty, personal care and health products for your business. Compare products and ask WELMES about wholesale availability and shipping.',
    intro: 'Build your next Japanese beauty assortment with WELMES, the B2B platform operated by Welmes株式会社. Browse products without an account, compare exact sizes and variants, and send a buying list for availability and shipping questions. Approved business accounts can view wholesale prices and place orders.',
    groups: [],
    guidance: 'Start with the products your customers need, then compare exact references and order quantities. Product availability, order sets and shipping are confirmed for the particular items and destination.',
  };
  return details ? { ...details, faq: commonFaq, enquiry: `/support?wholesale=${slug || 'all'}` } : null;
}

/** Only known categories can seed a draft; never replace a buyer's existing message. */
export function wholesaleEnquiryDraft(search: string, existing: string) {
  if (existing.trim()) return null;
  const slug = new URLSearchParams(search).get('wholesale');
  if (!slug || slug !== 'all' && !Object.hasOwn(categories, slug)) return null;
  const category = slug === 'all' ? 'Japanese beauty products' : categories[slug as keyof typeof categories].title;
  return `Hello WELMES, I would like to enquire about ${category}.\n\nProduct links or JAN codes:\nProduct size / variant:\nRequested quantity:\nDestination country:\nPreferred delivery date:\n\nPlease confirm availability, order options and shipping.`;
}
