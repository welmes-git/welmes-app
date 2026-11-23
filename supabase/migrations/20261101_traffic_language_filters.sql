-- The site supports fil (3 characters) and zh-TW (5 characters).
-- Preserve the installed reporting function, permissions and query optimizations.
do $migration$
declare definition text;
begin
 select pg_get_functiondef('public.admin_traffic_snapshot(integer,text,text,text)'::regprocedure) into definition;
 if position('length(p_language)>2' in definition)>0 then
  execute replace(definition,'length(p_language)>2','length(p_language)>5');
 elsif position('length(p_language)>5' in definition)=0 then
  raise exception 'TRAFFIC_LANGUAGE_GUARD_NOT_RECOGNIZED';
 end if;
end $migration$;
