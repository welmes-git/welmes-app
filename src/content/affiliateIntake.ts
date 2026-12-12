export const intakeVersion = 'application-2026-12-12';

const notices = {
  en: {
    title: 'WELMES Partners — applications and information',
    summary: 'Applications are open for businesses in Japan. You can read the guidance, submit an application and check its status. Referral links, permanent referrals, commission earning and payouts are not active yet.',
    privacyTitle: 'Application terms and privacy notice',
    terms: 'Submitting an application is a request for review. It does not appoint you as an affiliate, authorize promotion, create a permanent referral or promise commission. No fee, purchase or bank/tax document is required. A separate agreement and activation notice are required before compensated activity begins. Initially, compensated participation is limited to eligible businesses in Japan.',
    data: 'Welmes株式会社 (corporate number 4010401202702), 東京都港区西新橋３丁目４－４オープンレジデンシア虎ノ門５０２, uses your account identifier, contact name/email, business name, country, language and public channel URL only to assess and reply to your application and prevent abuse. We do not collect bank details, tax documents or referred-customer data in this application.',
    providers: 'Application records are stored by Supabase Pte. Ltd. in its Tokyo project. Vercel Inc. handles the website and request/security information in Japan, the USA and its global network. Our support email uses Google. Supabase support entities in the USA/Singapore and other published subprocessors, including ConfigCat in Hungary, and Vercel subprocessors in the USA, Spain and UK may process service/support information. Provider personnel may work internationally; processing is not limited to Japan. These are supplier processing arrangements, not public disclosure of your application or consent to unrelated marketing.',
    retention: 'Applications that have not become partner accounts are removed from the active application database after 90 days without an update. A minimal record of the notice version and acknowledgement remains with your WELMES account. Existing encrypted backups follow the company backup process; removal from the active database does not mean immediate erasure of every backup. Contact us to withdraw or request access, correction or deletion; we will explain any applicable retention exception and reapply removals if a backup is restored.',
    consent: 'I have read the application terms and privacy notice. I understand that this application does not enable affiliate earning.',
    workspace: 'Application workspace',
    workspaceHelp: 'Check your application below. Affiliate links, earnings and payouts will become available only after the relevant service is activated and your participation is approved.',
    waiting: 'Referral links, attribution, commission earning and payouts are preparing for activation.',
    privacyLink: 'Application terms and privacy',
  },
  ja: {
    title: 'WELMES Partners — 参加申請・ご案内',
    summary: '日本の事業者からの参加申請を受け付けています。ご案内の閲覧、申請、申請状況の確認ができます。紹介リンク、永続的な紹介関係、報酬発生、支払いはまだ開始していません。',
    privacyTitle: '参加申請条件・個人情報の取扱い',
    terms: '申請は審査の依頼です。パートナーへの任命、宣伝の許可、永続的な紹介関係、報酬の約束は生じません。申請料、購入、銀行・税務書類は不要です。有償の活動開始前に別途契約と開始の案内を行います。当初の有償参加は、条件を満たす日本の事業者に限定します。',
    data: 'Welmes株式会社（法人番号4010401202702）、東京都港区西新橋３丁目４－４オープンレジデンシア虎ノ門５０２は、アカウント識別子、担当者名・メール、事業者名、国、言語、公開チャンネルURLを申請審査・回答・不正防止のために使用します。この申請では銀行口座、税務書類、紹介顧客の情報は収集しません。',
    providers: '申請情報はSupabase Pte. Ltd.の東京プロジェクトに保存します。Vercel Inc.は日本・米国・世界のネットワークでウェブサイトとリクエスト・セキュリティ情報を処理します。問い合わせメールはGoogleを利用します。Supabaseの米国・シンガポールのサポート法人、ハンガリーのConfigCat等の公表された再委託先、Vercelの米国・スペイン・英国等の再委託先がサービス・サポート情報を処理する場合があります。供給者の担当者は世界各地で勤務するため、日本国内の処理に限定されません。申請の一般公開や無関係な広告への同意を意味しません。',
    retention: 'パートナーアカウントに移行していない申請は、更新のない状態が90日続いた後に稼働中の申請DBから削除します。案内の版と確認の最小限の記録はWELMESアカウントとともに保持します。既存の暗号化バックアップは会社のバックアップ手順で管理し、稼働DBからの削除が全バックアップの即時消去を意味するものではありません。取下げ・開示・訂正・削除のご相談は下記窓口へ。保存の例外を説明し、復元時は削除内容を再適用します。',
    consent: '申請条件と個人情報の取扱いを読みました。この申請で報酬が発生しないことを理解しました。',
    workspace: '申請ワークスペース',
    workspaceHelp: '以下で申請状況を確認できます。紹介リンク・収益・支払いは、対象サービスの開始と参加承認の後に利用可能になります。',
    waiting: '紹介リンク・帰属・報酬発生・支払いは準備中です。',
    privacyLink: '参加申請条件・個人情報の取扱い',
  },
  ko: {
    title: 'WELMES Partners — 참여 신청·이용 안내',
    summary: '일본 사업자의 참여 신청을 받습니다. 이용 안내 열람, 신청 및 신청 상태 확인이 가능합니다. 추천 링크·영구 추천 관계·수수료 발생·지급은 아직 시작하지 않았습니다.',
    privacyTitle: '참여 신청 조건 및 개인정보 안내',
    terms: '신청은 심사 요청이며 Affiliate 지정, 홍보 권한, 영구 추천 관계 또는 수수료 지급 약속을 만들지 않습니다. 신청비·구매·은행/세무 서류는 필요하지 않습니다. 유상 활동 전 별도 계약과 활성화 안내가 필요하며, 초기 유상 참여는 조건을 충족한 일본 사업자로 한정합니다.',
    data: 'Welmes株式会社(법인번호4010401202702), 東京都港区西新橋３丁目４－４オープンレジデンシア虎ノ門５０２는 계정 식별자, 담당자 이름·이메일, 사업자명, 국가, 언어, 공개 채널 URL을 신청 심사·답변·부정 이용 방지에 사용합니다. 이 신청에서는 은행정보·세무 서류·추천 고객 정보를 수집하지 않습니다.',
    providers: '신청 기록은 Supabase Pte. Ltd.의 도쿄 프로젝트에 저장합니다. Vercel Inc.는 일본·미국·세계 네트워크에서 웹사이트와 요청·보안 정보를 처리하며 문의 이메일에는 Google을 이용합니다. 미국·싱가포르의 Supabase 지원 법인, 헝가리 ConfigCat 등 공개된 하위처리자와 미국·스페인·영국 등의 Vercel 하위처리자가 서비스·지원 정보를 처리할 수 있습니다. 공급자 인력은 여러 국가에서 근무하므로 일본 내 처리로 한정되지 않습니다. 신청 내용을 일반 공개하거나 무관한 마케팅에 동의받는 것은 아닙니다.',
    retention: '파트너 계정으로 전환되지 않은 신청은 갱신 없이90일이 지나면 운영 신청DB에서 삭제합니다. 안내 버전·확인의 최소 기록은 WELMES 계정과 함께 보관합니다. 기존 암호화 백업은 회사 백업 절차로 관리하므로 운영DB 삭제가 모든 백업의 즉시 삭제를 뜻하지 않습니다. 철회·열람·정정·삭제는 아래 창구로 요청할 수 있고 보존 예외를 개별 설명하며 백업 복원 시 삭제 사항을 다시 적용합니다.',
    consent: '신청 조건과 개인정보 안내를 읽었으며, 이 신청으로 제휴 수수료가 발생하지 않음을 이해합니다.',
    workspace: '참여 신청 작업 공간',
    workspaceHelp: '아래에서 신청 상태를 확인할 수 있습니다. 추천 링크·수익·지급은 해당 서비스 활성화와 참여 승인 후 이용할 수 있습니다.',
    waiting: '추천 링크·추천 귀속·수수료 발생·지급은 준비 중입니다.',
    privacyLink: '참여 신청 조건·개인정보 안내',
  },
};

export function affiliateIntakeCopy(language: string) {
  const key = language.startsWith('ja') ? 'ja' : language.startsWith('ko') ? 'ko' : 'en';
  return { ...notices[key], language: key };
}
