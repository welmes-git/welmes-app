-- Daily report predicates formerly cast every timestamp to date, forcing
-- repeated scans of each partner's history. Preserve day boundaries while
-- allowing the existing time indexes to restrict each daily bucket.
begin;
do $$declare s text;old text;begin
 s:=pg_get_functiondef('public.affiliate_partner_report(integer)'::regprocedure);
 foreach old in array array['c.occurred_at','a.attributed_at','l.created_at'] loop
  if position(old||'::date=days.day' in s)=0 then raise exception 'AFFILIATE_REPORT_TIME_PREDICATE_DRIFT';end if;
  s:=replace(s,old||'::date=days.day',old||'>=days.day and '||old||'<days.day+interval ''1 day''');
 end loop;
 execute s;
end $$;
create index affiliate_qualified_click_time_idx on public.affiliate_click_events(link_id,occurred_at desc) where event_kind='qualified';
commit;
