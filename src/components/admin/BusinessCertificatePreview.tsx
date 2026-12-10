import { useEffect, useState } from 'react';
import { Download, ExternalLink, Loader2, RefreshCw } from 'lucide-react';
import { certificateSignedUrl } from '../../lib/db';
import { useAdminLanguage } from '../../context/AdminLanguageContext';

function CertificatePreview({ path }: { path?: string }) {
  const { language } = useAdminLanguage();
  const t = (ko: string, ja: string) => language === 'ja' ? ja : ko;
  const [revision, setRevision] = useState(0);
  const [document, setDocument] = useState<{ url: string; pdf: boolean; extension: string } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [zoom, setZoom] = useState(100);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    if (!path) return;
    void (async () => {
      try {
        const { data, error } = await certificateSignedUrl(path);
        if (controller.signal.aborted) return;
        if (error || !data) throw new Error('certificate');
        const response = await fetch(data.signedUrl, { signal: controller.signal, referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error('certificate');
        const blob = await response.blob();
        if (blob.size > 5242880) throw new Error('size');
        const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
        const header = String.fromCharCode(...bytes);
        const pdf = header.startsWith('%PDF-');
        const png = bytes[0] === 137 && header.slice(1, 4) === 'PNG';
        const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
        const webp = header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP';
        if (!pdf && !png && !jpg && !webp) throw new Error('format');
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(new Blob([blob], { type: pdf ? 'application/pdf' : png ? 'image/png' : jpg ? 'image/jpeg' : 'image/webp' }));
        setDocument({ url: objectUrl, pdf, extension: pdf ? 'pdf' : png ? 'png' : jpg ? 'jpg' : 'webp' });
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('error');
      }
    })();
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, revision]);
  const openOriginal = async () => {
    if (!path) return;
    const popup = window.open('about:blank', '_blank');
    if (!popup) { setOpenError(true); return; }
    popup.opener = null;
    setOpening(true); setOpenError(false);
    try {
      const { data, error } = await certificateSignedUrl(path);
      if (error || !data) throw new Error('certificate');
      popup.location.replace(data.signedUrl);
    } catch { popup.close(); setOpenError(true); }
    finally { setOpening(false); }
  };
  const button = 'inline-flex items-center justify-center gap-1.5 rounded-sm border border-line bg-white px-3 py-2 text-xs disabled:opacity-40';
  return <section aria-label={t('사업자등록증 미리보기', '事業者登録書類のプレビュー')} className="min-w-0 border-t lg:border-t-0 lg:border-l border-line bg-[#FAFAF8] p-5">
    <h4 className="text-sm font-semibold">{t('제출한 사업자 서류', '提出された事業者書類')}</h4>
    <p className="mt-2 text-xs leading-relaxed text-[#77776F]">{t('회사명·등록번호·대표자 등 신청 정보와 서류를 비교해 주세요. 서류의 진위는 관리자가 직접 확인합니다.', '会社名・登録番号・代表者など、申請情報と書類の内容を照合してください。書類の真正性は担当者が確認してください。')}</p>
    {!path ? <p className="my-12 text-center text-sm text-[#77776F]">{t('첨부된 사업자 서류가 없습니다.', '事業者書類が添付されていません。')}</p> : <>
      <div className="my-4 flex flex-wrap gap-2">
        <button className={button} onClick={() => { setDocument(null); setZoom(100); setOpenError(false); setState('loading'); setRevision(v => v + 1); }} disabled={state === 'loading'}><RefreshCw size={14}/>{t('다시 불러오기', '再読み込み')}</button>
        <button className={button} onClick={() => void openOriginal()} disabled={opening}><ExternalLink size={14}/>{t('새 탭에서 열기', '別のタブで開く')}</button>
        {document && <a className={button} href={document.url} download={`business-certificate.${document.extension}`}><Download size={14}/>{t('다운로드', 'ダウンロード')}</a>}
      </div>
      {openError && <p role="alert" className="mb-3 text-xs text-red-700">{t('새 탭을 열지 못했습니다. 팝업 허용 여부를 확인하고 다시 시도해 주세요.', '別のタブを開けませんでした。ポップアップの許可設定を確認して、再度お試しください。')}</p>}
      {state === 'loading' && <div role="status" className="flex h-80 items-center justify-center gap-2 text-sm"><Loader2 size={18} className="animate-spin"/>{t('서류를 불러오는 중입니다.', '書類を読み込んでいます。')}</div>}
      {state === 'error' && <p role="alert" className="flex h-80 items-center justify-center text-sm text-red-700">{t('서류를 불러올 수 없습니다. 다시 불러오기를 눌러 주세요. PDF·JPG·PNG·WEBP(5MB 이하)를 지원합니다.', '書類を読み込めませんでした。再読み込みをお試しください。PDF・JPG・PNG・WEBP（5MB以下）に対応しています。')}</p>}
      {document && (document.pdf ? <iframe title={t('사업자 서류 PDF', '事業者書類 PDF')} src={document.url} className="h-[56vh] min-h-80 w-full rounded-sm border border-line bg-white"/> : <>
        <div className="mb-2 flex items-center gap-2 text-xs">
          <button className={button} aria-label={t('축소', '縮小')} disabled={zoom <= 50} onClick={() => setZoom(v => v - 25)}>−</button>
          <span aria-live="polite">{zoom}%</span>
          <button className={button} aria-label={t('확대', '拡大')} disabled={zoom >= 200} onClick={() => setZoom(v => v + 25)}>＋</button>
          <button className={button} onClick={() => setZoom(100)}>{t('화면에 맞추기', '画面に合わせる')}</button>
        </div>
        <div className="h-[56vh] min-h-80 overflow-auto rounded-sm border border-line bg-white"><img src={document.url} alt={t('제출된 사업자 서류', '提出された事業者書類')} style={{ width: `${zoom}%`, maxWidth: 'none' }} onError={() => { setDocument(null); setState('error'); }}/></div>
      </>)}
      <p className="mt-3 text-xs text-[#77776F]">{t('관리자 권한으로만 열람합니다. 새 탭 링크는 5분간 유효하며 열 때마다 갱신됩니다.', '管理者権限で閲覧します。別タブ用のリンクは開くたびに更新され、有効期限は5分です。')}</p>
    </>}
  </section>;
}

export default function BusinessCertificatePreview({ path }: { path?: string }) {
  return <CertificatePreview key={path ?? "none"} path={path} />;
}
