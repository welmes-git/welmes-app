import { useEffect, useState } from 'react';
import { Mail, Send } from 'lucide-react';
import type { Member } from '../../store/useStore';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { supabase } from '../../lib/db';
import { LANGUAGE_NAMES } from '../../lib/localeRouting';
import { renderInformationRequest, requestReason, requestLocale, requestLanguages } from '../../lib/memberInformationMail';
import type { RequestLanguage } from '../../lib/memberInformationMail';

const requests = [
  { key: 'country', ko: '사업자 등록 국가', ja: '事業者の登録国' },
  { key: 'number', ko: '올바른 사업자 번호', ja: '正しい事業者登録番号' },
  { key: 'company', ko: '법적 회사명·사업장 주소', ja: '正式な会社名・事業所所在地' },
  { key: 'certificate', ko: '사업자 등록 증빙 서류', ja: '事業者登録を証明する書類' },
  { key: 'industry', ko: '업종·판매 채널', ja: '事業内容・販売チャネル' },
];
export default function MemberInformationRequest({ member, busy, onBusy, onQueued }: { member: Member; busy: boolean; onBusy: (value: boolean) => void; onQueued: () => Promise<void> }) {
  const { language } = useAdminLanguage();
  const t = (ko: string, ja: string) => language === 'ja' ? ja : ko;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(requests.map(item => item.key));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [mailLanguage, setMailLanguage] = useState<RequestLanguage>('en');
  const [savedLanguage, setSavedLanguage] = useState<RequestLanguage>('en');
  const [languageOwner, setLanguageOwner] = useState('');
  const [reload, setReload] = useState(0);
  const languageKey = `${member.id}:${reload}`;
  const languageReady = languageOwner === languageKey;
  useEffect(() => {
    if (!open) return;
    let active = true;
    void (async () => {
      try {
        const { data, error: failure } = await supabase.rpc('admin_member_mail_language', { p_member_id: member.id });
        if (failure) throw failure;
        if (!active) return;
        const locale = requestLocale(data);
        setMailLanguage(locale); setSavedLanguage(locale); setLanguageOwner(`${member.id}:${reload}`); setError('');
      } catch {
        if (active) setError(t('수신자의 언어를 불러오지 못했습니다. 다시 시도해 주세요.', '受信者の言語を取得できませんでした。再度お試しください。'));
      }
    })();
    return () => { active = false; };
    // Operator language changes do not replace the recipient's selected language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member.id, reload]);
  const reason = requestReason(mailLanguage, selected, note);
  const preview = renderInformationRequest({ companyName: member.companyName, language: mailLanguage, requestItems: selected, note });
  const send = async () => {
    if (!selected.length || reason.length > 2000 || busy || !languageReady) return;
    onBusy(true); setError('');
    try {
      const { error: failure } = await supabase.rpc('queue_member_information_request', { p_member_id: member.id, p_reason: reason, p_language: mailLanguage, p_items: selected, p_note: note.trim() });
      if (failure) {
        setError(failure.message.includes('REQUEST_RECENTLY_QUEUED') ? t('최근 요청이 이미 예약되었습니다. 5분 후 다시 요청할 수 있습니다.', '直近の依頼はすでに送信予約されています。5分後に再度依頼できます。') : t('요청을 저장하지 못했습니다. 다시 시도해 주세요.', '依頼を保存できませんでした。再度お試しください。'));
        return;
      }
      await onQueued();
    } catch { setError(t('요청을 완료하지 못했습니다. 목록을 새로고침한 후 발송 상태를 확인해 주세요.', '依頼を完了できませんでした。一覧を更新して送信状況をご確認ください。')); }
    finally { onBusy(false); }
  };
  return <section className="mt-5 rounded-sm border border-line bg-[#FAFAF8] p-4">
    <button type="button" disabled={busy} aria-expanded={open} onClick={() => setOpen(value => !value)} className="flex w-full items-center justify-center gap-2 rounded-sm border border-line bg-white px-3 py-2.5 text-sm font-medium disabled:opacity-50"><Mail size={16}/>{t('사업자 정보 보완 요청', '事業者情報の補足・修正を依頼')}</button>
    {open && <div className="mt-4 space-y-3">
      <p className="text-xs leading-5 text-ink-500">{t('가입 시 저장된 언어를 기본으로 사용합니다. 필요한 항목과 메일 내용을 확인하면 신청자가 정보를 수정하고 서류를 첨부해 다시 제출할 수 있습니다.', '登録時に保存された言語を初期値として使用します。依頼する項目と内容を確認してください。申請者は情報を修正し、書類を添付して再提出できます。')}</p>
      <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">{t('요청할 정보', '依頼する情報')}</legend>{requests.map(item => <label key={item.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selected.includes(item.key)} onChange={event => setSelected(value => event.target.checked ? [...value, item.key] : value.filter(key => key !== item.key))} className="mt-1"/>{t(item.ko, item.ja)}</label>)}</fieldset>
      <label className="block text-xs font-medium">{t('메일 발송 언어', 'メールの送信言語')}
        <select value={mailLanguage} disabled={!languageReady || busy} onChange={event => setMailLanguage(event.target.value as RequestLanguage)} className="mt-2 w-full rounded-sm border border-line bg-white p-2 text-sm">{requestLanguages.map(locale => <option key={locale} value={locale}>{LANGUAGE_NAMES[locale]}</option>)}</select>
      </label>
      <p className="text-xs text-ink-500">{languageReady ? `${t('저장된 언어', '保存された言語')}: ${LANGUAGE_NAMES[savedLanguage]}` : t('수신자의 언어를 확인하는 중…', '受信者の言語を確認中…')}</p>
      {!languageReady && error && <button type="button" onClick={() => setReload(value => value + 1)} className="text-xs underline">{t('다시 불러오기', '再読み込み')}</button>}
      <label className="block text-xs font-medium">{t('추가 안내 (선택한 발송 언어로 입력)', '追加の案内（選択した送信言語で入力）')}<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={1000} rows={3} className="mt-2 w-full rounded-sm border border-line bg-white p-2 text-sm"/></label>
      <p className="text-xs text-ink-500">{t('표준 요청 문구는 자동으로 번역됩니다. 추가 안내는 입력한 그대로 전달됩니다.', '定型の依頼文は選択言語に切り替わります。追加の案内は入力した内容のまま送信されます。')}</p>
      {languageReady && <div className="rounded-sm border border-line bg-white p-3 text-xs leading-5">
        <p className="font-medium">{t('실제 발송 메일 미리보기', '送信メールのプレビュー')}</p><p className="mt-2 break-all">{t('받는 사람', '宛先')}: {member.email}</p>
        <p className="my-2 font-medium" lang={mailLanguage}>{preview.subject}</p>
        <iframe title={t('사업자 정보 보완 요청 메일', '事業者情報の補足・修正依頼メール')} sandbox="" srcDoc={preview.html} className="h-[520px] w-full rounded-sm border border-line bg-white"/>
      </div>}
      {reason.length > 2000 && <p role="alert" className="text-xs text-red-700">{t('요청 내용이 너무 깁니다. 추가 안내를 줄여 주세요.', '依頼内容が長すぎます。追加の案内を短くしてください。')}</p>}
      <p className="text-xs text-ink-500">{t('발송은 예약 후 처리되며, 실패 시 관리자 목록의 신청 메일 발송 실패에서 확인할 수 있습니다.', 'メールは予約後に処理されます。送信に失敗した場合は、会員一覧の申請メール送信失敗欄で確認できます。')}</p>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      <button type="button" disabled={busy || !languageReady || !selected.length || reason.length > 2000} onClick={() => void send()} className="flex w-full items-center justify-center gap-2 rounded-sm bg-ink-900 px-3 py-2.5 text-sm text-white disabled:opacity-40"><Send size={14}/>{busy ? t('요청을 저장하는 중…', '依頼を保存中…') : t('확인한 내용으로 메일 발송 예약', 'この内容でメール送信を予約')}</button>
    </div>}
  </section>;
}
