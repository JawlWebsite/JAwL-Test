-- Optional one-time draft catalog. The founder must review assumptions,
-- local limits and tests before publishing. Never replace edited definitions.
begin;
with catalog(n,en,he,unit,boundary,coefficient,upper_bound) as (values
 (1,'Electric dryer cycles avoided','מחזורי מייבש שנחסכו','count','electricity',5040000,5),
 (2,'Cold wash loads','כביסה במים קרים','count','electricity',3240000,5),
 (3,'Air-dried dish loads','ייבוש כלים באוויר','count','electricity',2880000,5),
 (4,'Hot shower minutes avoided','דקות מקלחת חמה שנחסכו','min','thermal',837000,20),
 (5,'Eligible LED bulb-hours','שעות נורת לד','bulb_h','electricity',180000,24),
 (6,'Standby device-hours avoided','שעות המתנה שנחסכו','device_h','electricity',18000,24),
 (7,'Measured electricity saved','חיסכון חשמל מדוד','kWh','electricity',3600000,50),
 (8,'Walk instead of car','הליכה במקום נסיעה ברכב','km','transport',0,40),
 (9,'Cycle instead of car','רכיבה במקום נסיעה ברכב','km','transport',0,100),
 (10,'Bus instead of car','אוטובוס במקום רכב','km','transport',800000,200),
 (11,'Train instead of car','רכבת במקום רכב','km','transport',400000,200)
), templates as (
 select '00000000-0000-0000-0000-000000000001'::uuid c,
 ('70000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid a,
 jsonb_build_object('name',jsonb_build_object('en',en,'he',he),'boundary',boundary,'active',true,
 'assumptions','Provisional · SPEC §31 · '||case when n>=8 then
 'Only displaced car travel. Operational J per passenger-km at reference occupancy, excluding metabolism and manufacture. Verify occupancy locally.'
 when n=1 then '1.4 kWh per electric dryer cycle actually avoided, independent of drying time.'
 else 'Review local coefficient, evidence and limits before publication.' end,
 'rate',1000,'cap',100000,'fields',jsonb_build_array(jsonb_build_object(
 'key','x1','label',jsonb_build_object('en',en,'he',he),'unit',unit,'integer',unit='count','min',0.01,'max',upper_bound)),
 'formula',jsonb_build_array('*','x1',case when n>=8 then jsonb_build_array('-',2000000,coefficient) else to_jsonb(coefficient) end)) d
 from catalog
)
insert into public.action_versions(community_id,action_id,version,published,definition,sample)
select c,a,1,false,d,'{"x1":1}' from templates
where not exists(select 1 from public.action_versions where community_id=c and action_id=a)
on conflict do nothing;
commit;
