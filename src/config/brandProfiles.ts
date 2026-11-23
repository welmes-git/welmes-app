import type { BrandSlide } from '../components/BrandSlideshow';
/** Add only verified brand content and assets cleared for use. Keys match brandKey(). */
export interface BrandProfile {
  name?: string;
  slug?: string;
  upcoming?: boolean;
  slides?: BrandSlide[];
  collections?: { id: string; name: string; website: string }[];
  logo?: string;
  logoAspectRatio?: number;
  website?: string;
  description?: Partial<Record<string,string>>;
}
export const brandProfiles: Record<string, BrandProfile> = {
  'sun flore': {
    "name": "SUN FLORE",
    "slug": "sun-flore",
    "upcoming": false,
    "description": {
      "en": "Discover SUN FLORE Natural Treatment Shampoo 280ml, made in Japan and supplied through WELMES’s direct wholesale agreement with the brand. Contact us for wholesale terms.",
      "ko": "SUN FLORE 내추럴 트리트먼트 샴푸 280ml. 브랜드와 직접 도매 계약을 맺은 WELMES에서 일본산 헤어케어를 만나보세요. 도매 조건은 문의해 주세요.",
      "zh": "日本制造的日常头发及头皮护理洗发水。含霍霍巴籽油、蜂蜜、水解胶原蛋白、泛醇及植物提取物。",
      "zh-TW": "日本製造的日常頭髮及頭皮護理洗髮精。含荷荷芭籽油、蜂蜜、水解膠原蛋白、泛醇及植物萃取物。",
      "vi": "Dầu gội Nhật Bản chăm sóc tóc và da đầu hằng ngày. Chứa dầu hạt jojoba, mật ong, collagen thủy phân, panthenol và các chiết xuất thực vật.",
      "th": "แชมพูจากญี่ปุ่นสำหรับดูแลเส้นผมและหนังศีรษะในแต่ละวัน มีน้ำมันเมล็ดโจโจบา น้ำผึ้ง คอลลาเจนไฮโดรไลซ์ แพนทีนอล และสารสกัดจากพืช",
      "id": "Sampo Jepang untuk perawatan rambut dan kulit kepala sehari-hari. Mengandung minyak biji jojoba, madu, kolagen terhidrolisis, panthenol, dan ekstrak tumbuhan.",
      "fil": "Shampoo mula sa Japan para sa araw-araw na pangangalaga ng buhok at anit. May langis ng buto ng jojoba, pulot, hydrolyzed collagen, panthenol at mga katas ng halaman.",
      "es": "Champú japonés para el cuidado diario del cabello y el cuero cabelludo. Contiene aceite de semilla de jojoba, miel, colágeno hidrolizado, pantenol y extractos vegetales.",
      "fr": "Shampooing japonais pour le soin quotidien des cheveux et du cuir chevelu. Contient de l’huile de graines de jojoba, du miel, du collagène hydrolysé, du panthénol et des extraits végétaux.",
      "de": "Japanisches Shampoo für die tägliche Pflege von Haar und Kopfhaut. Mit Jojobasamenöl, Honig, hydrolysiertem Kollagen, Panthenol und Pflanzenextrakten.",
      "ru": "Японский шампунь для ежедневного ухода за волосами и кожей головы. Содержит масло семян жожоба, мёд, гидролизованный коллаген, пантенол и растительные экстракты.",
      "ja": "SUN FLOREのナチュラルトリートメントシャンプー280ml。日本製ヘアケアをWELMESのブランド直接卸でご紹介します。卸条件はお問い合わせください。"
    }
  },
  'smily method': {
    name: 'SMILY METHOD', slug: 'smily-method', upcoming: true,
    website: 'https://smilymethod.jp/',
    logo: '/brands/smily-method/logo.png',
    logoAspectRatio: 10,
    collections: [
      {
            "id": "series-1",
            "name": "THE TOKYO FAIRY",
            "website": "https://smilymethod.jp/collections/the-tokyo-fairy-basic-skin-care"
      },
      {
            "id": "series-2",
            "name": "THE TOKYO FAIRY フェイシャルマスク",
            "website": "https://smilymethod.jp/collections/ttf-facialmask"
      },
      {
            "id": "series-3",
            "name": "THE TOKYO FAIRY RESTART",
            "website": "https://smilymethod.jp/collections/ttfrestart"
      },
      {
            "id": "series-4",
            "name": "THE TOKYO FAIRY PREMIUM",
            "website": "https://smilymethod.jp/collections/ttf-premium"
      },
      {
            "id": "series-5",
            "name": "Lumisol ORANGE",
            "website": "https://smilymethod.jp/collections/lumisol-orange"
      },
      {
            "id": "series-6",
            "name": "HIFU",
            "website": "https://smilymethod.jp/collections/%E7%97%A9%E8%BA%AB-%E5%B0%8F%E9%A1%94%E3%82%B7%E3%83%AA%E3%83%BC%E3%82%BA"
      },
      {
            "id": "series-7",
            "name": "ReHAB",
            "website": "https://smilymethod.jp/collections/rehab"
      },
      {
            "id": "series-8",
            "name": "ni-Nin",
            "website": "https://smilymethod.jp/collections/ni-nin"
      },
      {
            "id": "series-9",
            "name": "20th Asian Games",
            "website": "https://smilymethod.jp/collections/20th-asian-games"
      },
      {
            "id": "series-10",
            "name": "NMNサプリメント",
            "website": "https://smilymethod.jp/pages/nmn-supplement-series"
      },
      {
            "id": "series-11",
            "name": "その他サプリメント シリーズ",
            "website": "https://smilymethod.jp/collections/supplement"
      }
],
    slides: [
      { desktop: '/brands/smily-method/slide-1-desktop.webp', mobile: '/brands/smily-method/slide-1-mobile.webp', title: 'THE TOKYO FAIRY — skincare collection' },
      { desktop: '/brands/smily-method/slide-2-desktop.webp', mobile: '/brands/smily-method/slide-2-mobile.webp', title: 'THE TOKYO FAIRY — lotion and serum' },
      { desktop: '/brands/smily-method/slide-3-desktop.webp', mobile: '/brands/smily-method/slide-3-mobile.webp', title: 'THE TOKYO FAIRY RESTART — eye sheet mask' },
      { desktop: '/brands/smily-method/slide-4-desktop.webp', mobile: '/brands/smily-method/slide-4-mobile.webp', title: 'THE TOKYO FAIRY — NMN36000' },
    ],
    description: {
      ko: 'SMILY METHOD의 상품을 WELMES에서 만나보세요. 새로운 도매 상품 컬렉션을 준비하고 있습니다.',
      en: 'Discover SMILY METHOD through WELMES. A new wholesale product collection is on its way.',
      fil: 'Tuklasin ang SMILY METHOD sa WELMES. Inihahanda pa ang koleksiyon ng produkto at mga detalye ng pakyawang order.',
      ja: 'SMILY METHODの商品をWELMESで。新しい卸商品コレクションを準備しています。',
      zh: '通过 WELMES 探索 SMILY METHOD。全新的批发商品系列正在筹备中。',
      'zh-TW': '透過 WELMES 探索 SMILY METHOD。全新的批發商品系列正在籌備中。',
    },
  },
};
