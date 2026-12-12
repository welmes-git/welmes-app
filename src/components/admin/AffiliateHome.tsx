import { useState } from 'react';
import { CheckCircle2, ChevronRight, CircleAlert, ClipboardList, CreditCard, FileCheck, History, Link2, Lock, Package, Percent, RefreshCw, ShieldAlert, TrendingUp, UserPlus, Users, Workflow } from 'lucide-react';
import { useAdminLanguage } from '../../context/AdminLanguageContext';
import { supabase } from '../../lib/supabase';
import type { Overview, View } from './AffiliateCenter';
import './AffiliateHome.css';

export type HomeStatus = {
  setup:string[]; missing:string[]; partner_steps:string[];
  armed:boolean; active:boolean; earning:boolean; product_links:boolean; invites:boolean;
  released:boolean; international:boolean; minimum:number; hold:number|null;
  bps:number; products:number; lifetime:number;
};

type Props = {
  overview:Overview; busy:boolean; refresh:()=>Promise<void>;
  navigate:(view:View)=>void; labels:Record<View,string>;
};

function Mark({small=false}:{small?:boolean}) {
  return <span className={small?'brand-mark-sm':'brand-mark'} aria-hidden="true">
    <svg width={small?10:16} height={small?10:16} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 7.5 18 12 9 16.5 18 21 6"/>
    </svg>
  </span>;
}

export default function AffiliateHome({overview:o,busy,refresh,navigate,labels}:Props) {
  const {language,a}=useAdminLanguage();
  const t=(ko:string,ja:string,en:string)=>language==='ko'?ko:language==='ja'?ja:en;
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState(false);
  const s=o.home;
  const waiting=s?.missing.includes('partner');
  const ready=s && !s.setup.length;
  const pending=Boolean(s?.armed && waiting && ready);
  const running=s?.active && s.earning && (s.invites||s.product_links);
  const count=(n:number|null)=>n??'—';
  const minimum=s?'¥'+s.minimum.toLocaleString('en-US'):'—';
  const hold=s?.hold?s.hold+t('일','日',' days'):'—';
  const scope=s?t('평생 추천','生涯紹介','Lifetime')+' '+s.lifetime+' · '+t('상품 링크','商品リンク','Product links')+' '+s.products:'—';
  const names:Record<string,string>={
    evidence:t('운영 증빙','運用証憑','Operating evidence'),country:a('국가 정책'),privacy:a('개인정보 정책'),
    disclosure:a('광고 표시 정책'),tax:a('세무 정책'),settlement:a('정산 정책'),return_hold:a('반품 보류 정책'),
    lifetime_referral:a('평생 회원 추천'),public:a('프로그램 공개'),products:a('상품 규칙'),catalog:a('적격'),
    rate:t('기본 1%','基本1%','Base 1%'),campaigns:t('간접 수수료·캠페인 해제','間接報酬・キャンペーン停止','Disable indirect fees and campaigns'),
    international:t('해외 지급 설정 확인','海外支払設定の確認','Check international settings'),
    offer:t('유상 계약 등록','契約登録','Issue agreement'),consent:t('파트너 동의','本人同意','Partner consent'),
    clearance:t('지급 심사','支払審査','Payee review'),
  };
  const describe=(keys:string[])=>keys.map(k=>names[k]||k).join(' · ');
  async function change(enable:boolean) {
    if(enable && !window.confirm(waiting
      ?t('첫 일본 파트너의 계약 동의와 지급 심사가 끝나면 수익형 제휴를 자동으로 켭니까?','日本の初回契約同意・支払審査後に自動開始しますか？','Start automatically after the first Japanese partner signs and clears review?')
      :t('신규 추천과 평생 1% 적립을 시작합니까?','新規紹介と生涯1%報酬を開始しますか？','Start referrals and lifetime 1% accrual?')))return;
    setSaving(true);
    setError(false);
    try {
      const result=await supabase.rpc('admin_switch_affiliate_program',{p_enable:enable,
        p_reason:enable?'Admin enabled paid referrals subject to current agreement and clearance':'Admin emergency stop of new referrals and pending activation'});
      setError(Boolean(result.error));
      await refresh();
    } catch { setError(true); } finally { setSaving(false); }
  }
  const cards=[
    ['applications',UserPlus,'mint',a('신청 심사'),a('신청 심사 대기')+' · '+count(o.applicationCount)],
    ['partners',Users,'blue',a('파트너'),t('계약 동의 및 지급 심사','契約同意と支払審査','Agreements and payee review')],
    ['products',Percent,'purple',t('수수료율','報酬率','Commission rate'),t('적격 상품 기본 1%','対象商品 基本1%','Eligible products · 1%')],
    ['products',Package,'amber',t('적격 상품 일괄 관리','対象商品の一括管理','Bulk product rules'),scope],
    ['links',Link2,'blue',a('링크'),t('회원 초대 및 상품 링크','会員招待と商品リンク','Invitations and product links')],
    ['lifetime',Workflow,'mint',t('추천 회원 및 귀속 주문','紹介会員と対象注文','Referrals and orders'),a('평생 회원 추천')],
    ['ledger',TrendingUp,'purple',t('원장·수익','台帳・収益','Ledger and earnings'),a('수수료 원장')],
    ['settlements',CreditCard,'mint',t('정산·지급','精算・支払','Settlement and payout'),a('지급 요청')+' '+count(o.requestCount)+' · '+a('정산 배치')+' '+count(o.batchCount)],
    ['refunds',ShieldAlert,'coral',t('환불·부정행위 관리','返金・不正管理','Refunds and fraud'),a('환불 검토')+' '+count(o.refundCount)+' · '+a('위험 검토')+' '+count(o.riskCount)],
  ] as const;
  const advanced=[
    ['settings',FileCheck,t('증빙 및 설정','証憑と設定','Evidence and settings'),t('계약 및 지급 통제','契約と支払管理','Agreements and controls')],
    ['policies',ClipboardList,a('출시 정책'),t('국가·유형 및 버전','国・種別と版','Countries, types and versions')],
    ['settings',Lock,t('개인정보','個人情報','Privacy'),t('보존 및 삭제','保存と削除','Retention and erasure')],
    ['audit',History,a('감사 기록'),t('관리자 변경 이력','管理者変更履歴','Admin changes')],
  ] as const;
  const checks=[
    [ready, !s?'—':ready?t('운영 정책 및 증빙 확인','運用方針・証憑確認済み','Policies and evidence checked'):describe(s.setup)],
    [s&&s.products>0&&s.lifetime>0,scope],
    [!waiting&&s, !s?'—':waiting?s.partner_steps.length?describe(s.partner_steps):t('첫 파트너 심사 및 계약 동의 대기','初回審査と契約同意待ち','Awaiting the first reviewed and signed partner'):t('계약 동의 및 지급 심사 완료','契約同意・支払審査済み','Signed and cleared partner available')],
  ] as const;
  const switchLabel=waiting&&ready?t('자동 활성화 예약','自動開始を予約','Schedule activation'):t('정식 활성화','正式開始','Activate');
  return <div className="affiliate-home"><div className="panel">
    <header className="panel-header">
      <div><div className="title-row"><Mark/><h2 className="panel-title">{a('제휴 관리')}</h2></div>
        <p className="panel-summary">WELMES Lifetime Affiliate</p>
      </div>
      <button type="button" className="inline-link" disabled={busy||saving} onClick={()=>void refresh()}><RefreshCw size={14} className="inline"/> {a('새로고침')}</button>
    </header>
    <section className="status-card">
      <div className="status-top">
        <div>
          <div className="status-heading-row" aria-live="polite">
            <h3 className="status-heading">{t('프로그램 상태','プログラム状況','Program status')}</h3>
            <span className={'pill '+(running?'pill-on':'pill-off')}>{!s?'—':running?'ON':s.active?t('일부 활성','一部稼働','Partial'):'OFF'}</span>
            <span className={'pill '+(ready?'pill-ready':'pill-blocked')}>{!s?t('조회 실패','取得失敗','Unavailable'):!ready?t('미충족','未完了','Missing')+' '+s.setup.length:
              pending?t('준비 완료 · 자동 활성화 예약','準備完了・自動開始待ち','Ready · scheduled'):waiting?t('준비 완료','準備完了','Setup complete'):running?t('운영 중','稼働中','Live'):t('활성화 가능','開始可能','Ready to activate')}</span>
          </div>
          <p className="status-desc">{pending?t('일본 파트너의 유상 계약 동의와 독립 지급 심사가 끝나면 자동으로 시작합니다.','日本の提携先の契約同意・独立支払審査後に自動開始します。','Starts when a Japanese partner signs and clears independent payee review.'):
            t('초대','招待','Invites')+' '+(!s?'—':s.invites?'ON':'OFF')+' · '+t('상품 링크','商品リンク','Product links')+' '+(!s?'—':s.product_links?'ON':'OFF')+' · '+t('적립','報酬','Accrual')+' '+(!s?'—':s.earning?'ON':'OFF')}</p>
        </div>
        <div className="status-actions">
          <button type="button" className="btn btn-activate" disabled={!ready||busy||saving||s.active||pending} onClick={()=>void change(true)}>{pending?t('자동 활성화 대기','自動開始待ち','Scheduled'):switchLabel}</button>
          <button type="button" className="btn btn-stop" disabled={saving} onClick={()=>void change(false)}>{t('긴급 중지','緊急停止','Emergency stop')}</button>
        </div>
      </div>
      {error&&<p role="alert">{t('설정을 변경하지 못했습니다. 현재 상태를 확인하세요.','変更できません。状態をご確認ください。','Change failed. Check current status.')}</p>}
      <div className="status-body">
        <div>
          <div className="checklist-label">{t('정식 활성화 조건','開始条件','Activation checks')}</div>
          <ul className="checklist">{checks.map(([ok,text],i)=><li key={i} className="check-item">
            <span className="check-left"><span className={'check-icon '+(ok?'ok':i===2?'':'unmet')}>{ok?<CheckCircle2 size={16}/>:<CircleAlert size={16}/>}</span>{text}</span>
            <button className="inline-link" onClick={()=>navigate(i===0?'settings':i===1?'products':'partners')}>{a(labels[i===0?'settings':i===1?'products':'partners'])} →</button>
          </li>)}</ul>
        </div>
        <div className="status-side">
          <div className="wait-box">
            <div><div className="wait-title">{a('신청 심사 대기')} · {count(o.applicationCount)}</div>
              <div className="wait-sub">{a('파트너')} {count(o.activePartnerCount)} · {a('신청 접수')} {!o.settings?'—':o.settings.applications_open?'ON':'OFF'}</div>
            </div>
            <span className="pill pill-wait">{o.applicationCount===null?'—':o.applicationCount===0?t('정상 대기','待機中','Standby'):a('신청 심사')}</span>
          </div>
          <div className="policy-strip">{[[t('평생 추천','生涯紹介','Lifetime'),!s||s.setup.includes('lifetime_referral')?'—':'1%'],[t('최소 지급','最低支払','Minimum'),minimum],[t('반품 보류','返品保留','Hold'),hold],[t('JST 월말','JST月末','JST month end'),!s||s.setup.includes('settlement')?'—':t('익월 15일','翌月15日','Next 15th')]].map(([k,v])=>
            <div className="policy-item" key={k}><span className="policy-k">{k}</span><span className="policy-v">{v}</span></div>)}</div>
        </div>
      </div>
    </section>
    <nav className="section" aria-label={a('제휴 운영 메뉴')}>
      <div className="section-head"><h3 className="section-title">{t('일상 관리','日常管理','Operations')}</h3>
        <button className="inline-link" onClick={()=>navigate('alerts')}>{a('운영 경보')} · {o.openAlertCount===null||o.deliveryCount===null?'—':o.openAlertCount+o.deliveryCount} →</button>
      </div>
      <div className="menu-grid">{cards.map(([view,Icon,color,title,description])=>
        <button type="button" className="menu-card" key={title} aria-label={view==='lifetime'?a(labels.lifetime):title} onClick={()=>navigate(view)}>
          <span className="menu-card-top"><span className={'icon-circle '+color}><Icon size={18} strokeWidth={1.75}/></span><ChevronRight className="card-arrow" size={16}/></span>
          <span className="menu-card-body"><span className="card-title-row"><span className="card-title">{title}</span></span>
            <span className="card-desc block">{description}</span></span>
        </button>)}</div>
    </nav>
    <details className="section">
      <summary className="section-title">{t('고급 설정','詳細設定','Advanced settings')}</summary>
      <div className="adv-grid">{advanced.map(([view,Icon,title,desc])=><button key={title} className="adv-card" onClick={()=>navigate(view)}>
        <span><span className="card-title">{title}</span><span className="card-desc block">{desc}</span></span>
        <span className="glyph-tile"><Icon size={17}/></span>
      </button>)}</div>
    </details>
    <footer className="panel-footer"><div className="brand-chip"><Mark small/><span className="brand-name">WELMES</span></div>
      <span className="footer-note">JPY · JST · {t('첫 지급','初回支払','First payout')} {!s?'—':s.released?'ON':'OFF'} · {a('해외 지급')} {!s?'—':s.international?'ON':'OFF'}</span></footer>
  </div></div>;
}
