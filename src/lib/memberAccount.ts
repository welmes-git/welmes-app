import type { Member } from '../store/useStore';
export function accountAccess(member: Pick<Member,'status'|'applicationState'>) {
 if(member.status==='suspended')return 'restricted' as const;
 if(member.status==='approved')return 'contact' as const;
 if(member.status==='pending'&&member.applicationState==='submitted')return 'review' as const;
 return 'application' as const;
}
export function legacyWishlist(raw: string | null): number[] {
 try { const state=JSON.parse(raw||'null')?.state;
  if(!state || state.wishlistOwner)return [];
  return [...new Set<number>((Array.isArray(state.wishlist)?state.wishlist:[]).filter((id:unknown)=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0))].slice(0,1000);
 }catch{return [];}
}
