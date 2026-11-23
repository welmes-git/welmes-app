/** Public company facts. Do not infer a tax ID, postal code or officer titles.
 * Registered office and founding date:
 * user-supplied 履歴事項全部証明書, IMG_5554.jpg page 1, approved 2026-10-28.
 * Corporate number: supplied by the user on 2026-11-04.
 * Names and contact channels: existing public WELMES footer.
 * The original certificate must never be copied into public assets.
 */
export interface CompanyProfile {
  legalName: string;
  brand: string;
  countryCode: string;
  foundingDate: string;
  registeredOffice: string;
  address: { streetAddress: string; addressLocality: string; addressRegion: string; addressCountry: string };
  companyRegistrationNumber: string;
  representatives: readonly string[];
  email: string;
  telephone: string;
  displayTelephone: string;
  website: string;
}

export const company: CompanyProfile = {
  legalName: 'Welmes株式会社',
  brand: 'WELMES',
  countryCode: 'JP',
  foundingDate: '2026-10-02',
  registeredOffice: '東京都港区西新橋3-4-4 オープンレジデンシア虎ノ門502',
  address: {
    streetAddress: '西新橋3-4-4 オープンレジデンシア虎ノ門502',
    addressLocality: '港区',
    addressRegion: '東京都',
    addressCountry: 'JP',
  },
  companyRegistrationNumber: '4010401202702',
  representatives: ['金居大太郎 (OTARO KANAI)', '김민규 (MINGYU KIM)'],
  email: 'welmes0001@gmail.com',
  telephone: '+81-70-2301-0090',
  displayTelephone: '+81 70-2301-0090',
  website: 'https://www.welmes.business/',
};
