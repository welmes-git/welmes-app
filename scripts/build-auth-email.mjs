import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
export const copy = {
 en: {title:'Confirm your email address',body:'Thank you for joining WELMES. Verify your email, then complete your business details to submit your membership application.',button:'Verify email address',steps:'Verify email → Business details → Application review',fallback:'If the button does not work, copy and paste this link into your browser.',ignore:'If you did not request this account, you can safely ignore this email.',help:'Need help?',support:'Contact support'},
 ko: {title:'이메일을 인증해 주세요',body:'WELMES에 오신 것을 환영합니다. 이메일 인증 후 사업자 정보를 입력하면 회원가입 신청을 접수할 수 있습니다.',button:'이메일 인증하기',steps:'이메일 인증 → 사업자 정보 입력 → 가입 심사',fallback:'버튼이 작동하지 않으면 아래 링크를 복사해 브라우저에 붙여 넣어 주세요.',ignore:'가입을 요청하지 않으셨다면 이 메일을 무시해 주세요.',help:'도움이 필요하신가요?',support:'고객지원'},
 ja: {title:'メールアドレスをご確認ください',body:'WELMESへようこそ。メールアドレスを確認後、事業者情報をご入力いただくと、会員登録の申請を受け付けます。',button:'メールアドレスを確認',steps:'メール確認 → 事業者情報の入力 → 登録審査',fallback:'ボタンが機能しない場合は、以下のリンクをコピーしてブラウザに貼り付けてください。',ignore:'登録を申請していない場合は、このメールを破棄してください。',help:'お困りですか？',support:'お問い合わせ'},
 zh: {title:'请验证您的电子邮箱',body:'欢迎加入 WELMES。验证邮箱后，请填写企业信息以提交会员申请。',button:'验证电子邮箱',steps:'验证邮箱 → 填写企业信息 → 会员审核',fallback:'如果按钮无法使用，请复制以下链接并粘贴到浏览器中。',ignore:'如果您未申请注册，请忽略此邮件。',help:'需要帮助？',support:'联系客服'},
 fil: {title:'Kumpirmahin ang iyong email address',body:'Salamat sa pagsali sa WELMES. Kumpirmahin ang iyong email, pagkatapos ay kumpletuhin ang impormasyon ng negosyo upang maisumite ang aplikasyon.',button:'Kumpirmahin ang email',steps:'Kumpirmahin ang email → Ilagay ang impormasyon ng negosyo → Pagsusuri ng aplikasyon',fallback:'Kung hindi gumagana ang button, kopyahin at i-paste ang link sa browser.',ignore:'Kung hindi ikaw ang gumawa ng account na ito, maaari mong balewalain ang email na ito.',help:'Kailangan ng tulong?',support:'Makipag-ugnayan sa suporta'},
};
export const branch = (key, source = copy) => Object.keys(source).filter(lang => lang !== 'en').map((lang,i)=>`{{ ${i?'else if':'if'} eq .Data.language "${lang}" }}${source[lang][key]}`).join('')+`{{ else }}${source.en[key]}{{ end }}`;
export const confirmationSubject = `[WELMES] ${branch('title')}`;
export function renderEmail(language, source = copy, landing = 'register') {
 const c = language ? source[language] : Object.fromEntries(Object.keys(source.en).map(k=>[k,branch(k, source)]));
 const url = language ? `https://www.welmes.business/${landing}#preview-only` : '{{ .ConfirmationURL }}';
 const lang = language || branch('language', Object.fromEntries(Object.keys(source).map(lang => [lang, { language: lang }])));
 return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${c.title}</title></head>
<body style="margin:0;padding:0;background-color:#f5f4f4;color:#333333;font-family:Arial,'Hiragino Sans','Malgun Gothic','Microsoft YaHei',sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${c.body}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f4f4;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background-color:#ffffff;border:1px solid #e5e3e3;">
<tr><td align="center" style="padding:36px 24px;background-color:#f6efe2;border-bottom:1px solid #e5e3e3;">
<a href="https://www.welmes.business" style="text-decoration:none;color:#141414;"><span style="display:block;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:400;letter-spacing:9px;line-height:36px;">WELMES</span><span style="display:block;margin-top:6px;font-size:10px;letter-spacing:5px;line-height:16px;color:#6c6a6a;">BUSINESS</span></a></td></tr>
<tr><td style="padding:36px 24px 32px;">
<h1 style="margin:0 0 20px;font-size:26px;line-height:36px;font-weight:500;color:#141414;">${c.title}</h1>
<p style="margin:0 0 28px;font-size:15px;line-height:26px;">${c.body}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#141414" style="border-radius:4px;"><a href="${url}" style="display:block;padding:16px 20px;border:1px solid #141414;border-radius:4px;font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">${c.button}</a></td></tr></table>
<p style="margin:22px 0 0;font-size:12px;line-height:22px;text-align:center;color:#6c6a6a;">${c.steps}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid #e5e3e3;"><tr><td style="padding-top:24px;">
<p style="margin:0 0 10px;font-size:12px;line-height:21px;color:#6c6a6a;">${c.fallback}</p>
<a href="${url}" style="font-size:12px;line-height:20px;word-break:break-all;overflow-wrap:anywhere;color:#333333;text-decoration:underline;">${url}</a>
<p style="margin:20px 0 0;font-size:12px;line-height:21px;color:#6c6a6a;">${c.ignore}</p></td></tr></table></td></tr>
<tr><td align="center" style="padding:24px;border-top:1px solid #e5e3e3;background-color:#fafafa;font-size:12px;line-height:22px;color:#6c6a6a;">${c.help} <a href="https://www.welmes.business/support" style="color:#333333;text-decoration:underline;">${c.support}</a><br><span style="font-size:11px;letter-spacing:1px;">Welmes株式会社 · welmes.business</span></td></tr>
</table></td></tr></table></body></html>\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
 fs.writeFileSync(new URL('supabase/templates/confirmation.html',root),renderEmail());
 fs.writeFileSync(new URL('supabase/templates/confirmation-subject.txt',root),confirmationSubject);
 for (const language of Object.keys(copy)) fs.writeFileSync(new URL(`docs/email-previews/confirmation-${language}.html`,root),renderEmail(language));
 console.log(`Generated confirmation template and ${Object.keys(copy).length} language previews.`);
}
