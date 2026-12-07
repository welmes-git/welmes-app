import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {useAdminLanguage} from '../../context/AdminLanguageContext';
import type {Product} from '../../store/useStore';
import {smilyRule} from '../../lib/smilyPricing';
export default function SmilyPricingControls({product,onSaved}:{product:Product;onSaved:()=>void}) {
 const {language}=useAdminLanguage();const ja=language==='ja';const [enabled,setEnabled]=useState<boolean>();const [busy,setBusy]=useState(false);const [error,setError]=useState(false);
 const [available,setAvailable]=useState<number|null>(null);
 useEffect(()=>{
  let alive=true;
  if(!smilyRule(product))return;
  void Promise.all([
   supabase.from('smily_price_rules').select('test_enabled').eq('product_id',product.id).single(),
   supabase.from('product_supply_policies').select('option_key,availability,available_units,valid_until').eq('product_id',product.id).in('option_key',['','SMILY_TEST_6']),
  ]).then(([rule,policies])=>{
   if(!alive)return;
   const policy=policies.data?.find(p=>p.option_key==='SMILY_TEST_6') ?? policies.data?.find(p=>p.option_key==='');
   setAvailable(policies.error?null:policy?(policy.availability==='physical'&&Date.parse(policy.valid_until)>Date.now()?policy.available_units:0):product.stock);
   setEnabled(rule.data?.test_enabled);setError(!!rule.error||!!policies.error);
  });
  return()=>{alive=false;};
 },[product]);
 const rule=smilyRule(product);
 if(!rule)return null;
 async function toggle(){setBusy(true);setError(false);const {error}=await supabase.rpc('smily_set_test_enabled',{p_product_id:product.id,p_enabled:!enabled});setBusy(false);if(error)setError(true);else onSaved();}
 return <div className="m-5 rounded-sm border border-line bg-[#FAFAF8] p-4 text-sm leading-6"><p className="font-medium">SMILY METHOD · 55% / 52% / 50%</p><p>{ja?'ケース入数と価格は専用ルールで管理しています。下の汎用価格・セット設定は変更しないでください。':'케이스 입수와 가격은 전용 규칙으로 관리합니다. 아래 일반 가격·세트 설정은 변경하지 마세요.'}</p>
 {rule.testEligible&&<><p className="mt-2">{ja?'少量お試しは65%。先に実在庫を保存してください。切替は直ちに反映され、編集画面を閉じます。':'소량 테스트는 65%입니다. 실제 재고를 먼저 저장해 주세요. 변경은 즉시 반영되며 편집창이 닫힙니다.'}</p><button type="button" disabled={busy||enabled===undefined||(!enabled&&(available==null||available<6))} onClick={()=>void toggle()} className="mt-3 underline disabled:opacity-40">{enabled?(ja?'少量お試しを停止':'소량 테스트 중지'):(ja?'6個・12個のお試しを有効化':'6개·12개 테스트 활성화')}</button></>}
 {error&&<p role="alert" className="mt-2">{ja?'設定を確認できませんでした。在庫と権限を確認し、再度お試しください。':'설정을 확인하지 못했습니다. 재고와 권한을 확인한 뒤 다시 시도해 주세요.'}</p>}
 </div>;
}
