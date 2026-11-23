import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderEmail, branch } from './build-auth-email.mjs';
const rows = {
 en: ['Reset your WELMES password','We received a request to reset your password. Use the button below to choose a new password. For your security, the link expires and can only be used once.','Reset password','Open link → Set new password → Sign in again','If you did not request a password reset, ignore this email. Your password will remain unchanged.','If the button does not work, copy and paste this link into your browser.'],
 ko: ['WELMES 비밀번호 재설정','비밀번호 재설정 요청을 받았습니다. 아래 버튼을 눌러 새 비밀번호를 설정해 주세요. 보안을 위해 링크에는 유효기간이 있으며 한 번만 사용할 수 있습니다.','비밀번호 재설정','링크 열기 → 새 비밀번호 설정 → 다시 로그인','비밀번호 재설정을 요청하지 않았다면 이 이메일을 무시해 주세요. 비밀번호는 변경되지 않습니다.','버튼이 작동하지 않으면 아래 링크를 복사해 브라우저에 붙여 넣어 주세요.'],
 ja: ['WELMESのパスワード再設定','パスワード再設定のリクエストを受け付けました。下のボタンから新しいパスワードを設定してください。安全のため、このリンクには有効期限があり、一度だけ使用できます。','パスワードを再設定','リンクを開く → 新しいパスワードを設定 → 再ログイン','再設定をリクエストしていない場合は、このメールを破棄してください。パスワードは変更されません。','ボタンが機能しない場合は、以下のリンクをコピーしてブラウザに貼り付けてください。'],
 zh: ['重置 WELMES 密码','我们收到了密码重置请求。请点击下方按钮设置新密码。为保障安全，此链接有有效期限且只能使用一次。','重置密码','打开链接 → 设置新密码 → 重新登录','如果您未申请重置密码，请忽略此邮件。您的密码不会改变。','如果按钮无法使用，请复制以下链接并粘贴到浏览器中。'],
 es: ['Restablecer su contraseña de WELMES','Recibimos una solicitud para restablecer su contraseña. Pulse el botón para elegir una nueva. Por seguridad, el enlace caduca y solo puede utilizarse una vez.','Restablecer contraseña','Abrir enlace → Crear contraseña → Iniciar sesión','Si no solicitó este cambio, ignore el correo. Su contraseña no cambiará.','Si el botón no funciona, copie y pegue este enlace en su navegador.'],
 fr: ['Réinitialiser votre mot de passe WELMES','Nous avons reçu une demande de réinitialisation. Utilisez le bouton pour choisir un nouveau mot de passe. Pour votre sécurité, le lien expire et ne peut être utilisé qu’une fois.','Réinitialiser le mot de passe','Ouvrir le lien → Choisir un mot de passe → Se reconnecter','Si vous n’avez pas demandé ce changement, ignorez cet e-mail. Votre mot de passe restera inchangé.','Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur.'],
 de: ['Ihr WELMES-Passwort zurücksetzen','Wir haben eine Anfrage zum Zurücksetzen Ihres Passworts erhalten. Wählen Sie über die Schaltfläche ein neues Passwort. Aus Sicherheitsgründen läuft der Link ab und kann nur einmal verwendet werden.','Passwort zurücksetzen','Link öffnen → Neues Passwort wählen → Erneut anmelden','Wenn Sie dies nicht angefordert haben, ignorieren Sie diese E-Mail. Ihr Passwort bleibt unverändert.','Falls die Schaltfläche nicht funktioniert, kopieren Sie diesen Link in Ihren Browser.'],
 vi: ['Đặt lại mật khẩu WELMES','Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu. Nhấn nút bên dưới để tạo mật khẩu mới. Để đảm bảo an toàn, liên kết có thời hạn và chỉ dùng được một lần.','Đặt lại mật khẩu','Mở liên kết → Tạo mật khẩu mới → Đăng nhập lại','Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này. Mật khẩu của bạn sẽ không thay đổi.','Nếu nút không hoạt động, hãy sao chép liên kết này vào trình duyệt.'],
 th: ['รีเซ็ตรหัสผ่าน WELMES','เราได้รับคำขอรีเซ็ตรหัสผ่าน กรุณากดปุ่มด้านล่างเพื่อตั้งรหัสผ่านใหม่ เพื่อความปลอดภัย ลิงก์มีวันหมดอายุและใช้ได้เพียงครั้งเดียว','รีเซ็ตรหัสผ่าน','เปิดลิงก์ → ตั้งรหัสผ่านใหม่ → เข้าสู่ระบบอีกครั้ง','หากคุณไม่ได้ขอรีเซ็ตรหัสผ่าน ให้ข้ามอีเมลนี้ รหัสผ่านของคุณจะไม่เปลี่ยนแปลง','หากปุ่มไม่ทำงาน ให้คัดลอกลิงก์นี้ไปวางในเบราว์เซอร์'],
 id: ['Atur ulang kata sandi WELMES','Kami menerima permintaan untuk mengatur ulang kata sandi Anda. Gunakan tombol di bawah untuk membuat kata sandi baru. Demi keamanan, tautan memiliki masa berlaku dan hanya dapat digunakan sekali.','Atur ulang kata sandi','Buka tautan → Buat kata sandi baru → Masuk kembali','Jika Anda tidak meminta pengaturan ulang, abaikan email ini. Kata sandi Anda tidak akan berubah.','Jika tombol tidak berfungsi, salin dan tempel tautan ini ke peramban.'],
 fil: ['I-reset ang iyong password sa WELMES','Nakatanggap kami ng kahilingan para i-reset ang password mo. Gamitin ang button sa ibaba upang gumawa ng bagong password. Para sa seguridad, may bisa lamang nang takdang panahon ang link at isang beses lang magagamit.','I-reset ang password','Buksan ang link → Gumawa ng bagong password → Mag-log in muli','Kung hindi ikaw ang humiling ng pag-reset, balewalain ang email na ito. Hindi magbabago ang password mo.','Kung hindi gumagana ang button, kopyahin at i-paste ang link sa browser.'],
 ru: ['Сброс пароля WELMES','Мы получили запрос на сброс пароля. Нажмите кнопку ниже, чтобы задать новый пароль. В целях безопасности ссылка имеет срок действия и используется только один раз.','Сбросить пароль','Открыть ссылку → Задать пароль → Войти снова','Если вы не запрашивали сброс пароля, проигнорируйте письмо. Ваш пароль останется прежним.','Если кнопка не работает, скопируйте ссылку в браузер.'],
};
export const recoveryCopy = Object.fromEntries(Object.entries(rows).map(([lang,row]) => {
 const locale=JSON.parse(fs.readFileSync(new URL(`../src/locales/${lang}/translation.json`,import.meta.url)));
 const [title,body,button,steps,ignore,fallback]=row;
 return [lang,{title,body,button,steps,ignore,fallback,help:'',support:locale.footer.support}];
}));
export const recoverySubject = `[WELMES] ${branch('title',recoveryCopy)}`;
export const recoveryHtml = () => renderEmail(undefined,recoveryCopy,'reset-password');
if (process.argv[1] === fileURLToPath(import.meta.url)) {
 const root=new URL('../',import.meta.url);
 fs.mkdirSync(new URL('supabase/templates/',root),{recursive:true});
 fs.writeFileSync(new URL('supabase/templates/recovery.html',root),recoveryHtml());
 fs.writeFileSync(new URL('supabase/templates/recovery-subject.txt',root),recoverySubject);
 for(const lang of Object.keys(recoveryCopy)) fs.writeFileSync(new URL(`docs/email-previews/recovery-${lang}.html`,root),renderEmail(lang,recoveryCopy,'reset-password'));
 console.log(`Generated recovery template and ${Object.keys(recoveryCopy).length} language previews.`);
}
