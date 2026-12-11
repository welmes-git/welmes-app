import AdminLanguageSelect from "./AdminLanguageSelect";
import {useAdminLanguage} from '../../context/AdminLanguageContext';
import { useState,useEffect,useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Package,
  ClipboardList,
  Landmark,
  MessageCircle,
  TrendingUp,
  Truck,
  WalletCards,
  ArrowUpRight,
  LogOut,
  RefreshCw,
  Menu,
  X,
} from "lucide-react";
import Logo from "../Logo";
import { ADMIN_SECTIONS } from "../../lib/adminConsole";
import type { AdminSection } from "../../lib/adminConsole";
import { useStore } from "../../store/useStore";
import { supabase } from "../../lib/supabase";
import "./adminConsole.css";
const icons = {
  dashboard: LayoutDashboard,
  members: Users,
  products: Package,
  orders: ClipboardList,
  payments: Landmark,
  support: MessageCircle,
  growth: TrendingUp,
  traffic: TrendingUp,
  affiliates: WalletCards,
};
export default function AdminShell({
  active,
  onNavigate,
  onRefresh,
  refreshing = false,
  updatedAt,
  notice = 0,
  supportNotice = 0,
  children,
}: {
  active: AdminSection | "supply";
  onNavigate?: (tab: AdminSection) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  updatedAt?: string;
  notice?: number;
  supportNotice?: number;
  children: React.ReactNode;
}) {
 const {a,language,locale} = useAdminLanguage();

  const navRef=useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(false);
  useEffect(()=>{navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest'});},[active,mobile]);
  const navigate = useNavigate();
  const currentUser = useStore((s) => s.currentUser);
  const logout = useStore((s) => s.logout);
 const [partnerAccount,setPartnerAccount]=useState<{authId:string;active:boolean}|null>(null);
 const partnerRole=partnerAccount?.authId===currentUser?.authId&&partnerAccount?.active;
 useEffect(()=>{
   const authId=currentUser?.authId;
   if(!authId)return;
   let active=true;
   void supabase.from('affiliate_accounts').select('id').eq('auth_user_id',authId).eq('status','active').maybeSingle()
     .then(({data})=>{if(active)setPartnerAccount({authId,active:!!data});});
   return()=>{active=false;};
 },[currentUser?.authId]);
  const item = ADMIN_SECTIONS.find((item) => item.id === active);
  const navigateTo = (tab: AdminSection) => {
    setMobile(false);
    if (onNavigate) onNavigate(tab);
    else navigate(`/admin?tab=${tab}`);
  };
  return (
    <div lang={language} className="admin-console min-h-screen bg-[#FAFAF8] text-ink-900">
      {mobile && (
        <button
          aria-label={a("메뉴 닫기 배경")}
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        aria-label={a("관리자 메뉴")}
        className={`fixed inset-y-0 left-0 z-50 w-[244px] border-r border-line bg-white flex flex-col transition-transform lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full hidden lg:flex"}`}
      >
        <div className="h-24 px-6 border-b border-line flex items-center justify-between">
          <Link to="/" aria-label={a("WELMES 홈")}>
            <Logo />
          </Link>
          <button
            className="lg:hidden"
            aria-label={a("관리자 메뉴 닫기")}
            onClick={() => setMobile(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 pt-6 pb-4">
          <p className="text-[10px] tracking-[0.18em] text-ink-500">{a("MANAGEMENT CONSOLE")}</p>
          <p className="text-xs mt-2 text-ink-500">{a("사업 운영을 위한 작업 공간")}</p>
        </div>
        <nav ref={navRef} className="flex-1 min-h-0 overflow-y-auto px-3 pb-6">
          <Link to="/admin?tab=affiliates" onClick={()=>setMobile(false)} aria-current={active==="affiliates"?"page":undefined} className={`mb-2 flex items-center gap-3 p-3 text-[13px] rounded-sm ${active==="affiliates"?"bg-ink-900 text-white":"text-ink-700 hover:bg-sunken"}`}><WalletCards size={17}/><span>{a("제휴 관리")}</span></Link>
          <Link to="/admin/operations" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('운영 확인')}</Link>
          <Link to="/admin/product-reviews" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('상품 · 목적국 검토')}</Link>
          <Link to="/admin/fulfilments" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('부분출하 · 배송 · 반품')}</Link>
          <Link to="/admin/supply-evidence" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('공급 증빙 · 구매 단위')}</Link>
          <Link to="/admin/commerce-metrics" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('거래 기록 지표')}</Link>
          <Link to="/admin/quotations" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('견적 요청 · 확정 조건')}</Link>
          <Link to="/admin/trade-documents" onClick={()=>setMobile(false)} className="flex p-3 text-[13px] text-ink-700 hover:bg-sunken">{a('무역서류 · 검토 발행')}</Link>
          {["경영", "운영", "성장"].map((group) => (
            <div key={a(group)} className="mt-4">
              <p className="px-3 pb-2 text-[11px] text-ink-500">{a(group)}</p>
              {ADMIN_SECTIONS.filter((item) => item.group === group && item.id !== "affiliates").map(
                (item) => {
                  const Icon = icons[item.id];
                  const count = item.id === "members" ? notice : item.id === "support" ? supportNotice : 0;
                  return (
                    <button
                      key={item.id}
                      aria-label={a(item.label)}
                      aria-current={active === item.id ? "page" : undefined}
                      onClick={() => navigateTo(item.id)}
                      className={`w-full flex items-center gap-3 p-3 text-[13px] rounded-sm text-left transition-colors ${active === item.id ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-[#FAFAF8]"}`}
                    >
                      <Icon size={17} />
                      <span className="flex-1">{a(item.label)}</span>
                      {count > 0 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-sm ${active === item.id ? "bg-white/15" : "bg-[#FAFAF8]"}`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                },
              )}
              {group === "성장" && (
                <Link
                  to="/admin/supply"
                  onClick={() => setMobile(false)}
                  aria-current={active === "supply" ? "page" : undefined}
                  className={`w-full flex items-center gap-3 p-3 text-[13px] rounded-sm ${active === "supply" ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-[#FAFAF8]"}`}
                >
                  <Truck size={17} />{a("공급사 · 발주 · 정산")}</Link>
              )}
            </div>
          ))}
        </nav>
        <div className="p-4 border-t border-line">
          <Link to="/partners/dashboard" onClick={()=>setMobile(false)} className="flex items-center gap-2 p-2 text-xs text-ink-700"><WalletCards size={14}/>{a("파트너 포털")}{partnerRole&&<span className="ml-auto text-[10px] text-ink-500">{a("승인 파트너")}</span>}</Link>
          <Link
            to="/"
            className="text-xs text-ink-500 flex items-center gap-2 p-2"
          >{a("스토어 보기")}<ArrowUpRight size={14} />
          </Link>
          <button
            onClick={async () => {
              if (await logout()) navigate("/");
            }}
            className="p-2 text-xs text-ink-500 flex items-center gap-2"
          >
            <LogOut size={14} />{a("로그아웃")}</button>
        </div>
      </aside>
      <main className="lg:ml-[244px] min-w-0">
        <header className="sticky top-0 z-30 bg-[#FAFAF8]/95 backdrop-blur border-b border-line px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              aria-label={a("관리자 메뉴 열기")}
              className="lg:hidden"
              onClick={() => setMobile(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <p className="text-[10px] tracking-[0.13em] text-ink-500">
                WELMES / {active === "supply" ? "SUPPLY" : "BUSINESS"}
              </p>
              <h1 className="text-base font-medium mt-1">
                {a(item?.label || "공급사 · 발주 · 정산")}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-4"><AdminLanguageSelect/>
            {onRefresh && (
              <button
                disabled={refreshing}
                onClick={onRefresh}
                className="console-button-secondary flex gap-2 items-center text-xs"
                aria-label={a("운영 데이터 새로고침")}
              >
                <RefreshCw
                  size={14}
                  className={refreshing ? "animate-spin" : ""}
                />
                <span className="hidden sm:inline">{a("새로고침")}</span>
              </button>
            )}
            <div className="hidden md:block text-right">
              <p className="text-xs font-medium truncate max-w-48">
                {currentUser?.representative ||
                  currentUser?.companyName ||
                  a("관리자")}
              </p>
              <p className="text-[10px] text-ink-500 mt-1">{a("관리자 권한")}{partnerRole?` · ${a("승인 파트너")}`:""}</p>
            </div>
          </div>
        </header>
        <div className="max-w-[1600px] mx-auto p-4 sm:p-6 xl:p-8">
          <div className="flex flex-col sm:flex-row justify-between gap-1 text-xs text-ink-500 mb-6">
            <p>
              {a(item?.description ||
                "공급 조건부터 발주와 정산까지 연결해 관리하세요.")}
            </p>
            {updatedAt && (
              <p className="tabular-nums shrink-0">{a("조회")}{" "}
                {new Intl.DateTimeFormat(locale, {
                  timeZone: "Asia/Tokyo",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                }).format(new Date(updatedAt))}{" "}
                JST
              </p>
            )}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
