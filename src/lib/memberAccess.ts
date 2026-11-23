import {supabase} from './supabase';
export type MemberAccessStatus='pending'|'approved'|'rejected'|'suspended';
export interface MemberAccessEvent {
 id:string;member_id:string;actor_id:string;action:'suspend'|'restore';previous_status:MemberAccessStatus;next_status:MemberAccessStatus;
 previous_revision:number;next_revision:number;reason:string;created_at:string;
}
export interface MemberAccessResult {member_id:string;status:MemberAccessStatus;access_revision:number;event_id:string;reused:boolean}
export async function setMemberAccess(input:{memberId:string;action:'suspend'|'restore';expectedStatus:MemberAccessStatus;expectedRevision:number;reason:string;requestKey:string}):Promise<MemberAccessResult>{
 const {data,error}=await supabase.rpc('admin_set_member_access',{
  p_member_id:input.memberId,p_action:input.action,p_expected_status:input.expectedStatus,p_expected_revision:input.expectedRevision,
  p_reason:input.reason.trim(),p_request_key:input.requestKey,
 });
 if(error)throw new Error(error.message);
 if(!data?.event_id||data.member_id!==input.memberId||!Number.isSafeInteger(data.access_revision))throw new Error('MEMBER_ACCESS_RESULT_INVALID');
 return data as MemberAccessResult;
}
export async function fetchMemberAccessEvents(memberId:string):Promise<MemberAccessEvent[]>{
 const {data,error}=await supabase.from('member_access_events').select('id,member_id,actor_id,action,previous_status,next_status,previous_revision,next_revision,reason,created_at').eq('member_id',memberId).order('created_at',{ascending:false}).limit(20);
 if(error)throw new Error(error.message);
 return (data??[]) as MemberAccessEvent[];
}
