-- Loaded by templates.sql as the MFA Founder. Both branches and both write
-- modes must be checked even when the sample gives a positive number.
select d as watts,sample as readings,id as old_id from examples where key='powerHours' \gset
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(:'watts','{formula}',f),:'readings'),reason)
 from (values
 ('["+","x1","x2"]'::jsonb,'incompatible formula units'),
 ('["min","x1","x2"]','incompatible formula units'),
 ('["if_gt","x1","x2",1,2]','incompatible formula units'),
 ('["if_gte","x1",0,"x1","x2"]','incompatible formula units'),
 ('["*","x1","x2"]','formula must yield joules'),
 ('["*",["*","x1","x2"],60]','formula must yield joules'),
 ('["/","x1","x1"]','formula must yield joules')) bad(f,reason);
select denied(format('select save_action(%L,%L,1,%L,%L,%L)',:c,:'old_id',
 jsonb_set(:'watts','{formula}','["+","x1","x2"]'),:'readings',mode),'incompatible formula units')
 from (values(true),(false)) modes(mode);
select ok((select count(*)=1 and bool_and(definition=:'watts'::jsonb) from action_versions where action_id=:'old_id'),'invalid edit leaves history intact');
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(d,'{formula,2}','1000'),sample),'formula must yield joules')
 from examples where key='kilowattHours';
select denied(format('select preview_action(%L,%L,%L)',:c,jsonb_set(d,'{fields,1,unit}','"kWh"'),sample),'incompatible formula units')
 from examples where key='energyDifference';
