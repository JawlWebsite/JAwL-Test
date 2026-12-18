select jsonb_build_object('public',jsonb_build_object('navigation',jsonb_build_object(
 'home','account','scale',1,'layout','grid','tabs',jsonb_agg(jsonb_build_object(
 'id',k,'icon','◎','label',jsonb_build_object('he','שם','en',k),'visible',k<>'wallet') order by k)))) as d
 from unnest(array['spiral','report','wallet','governance','account']) k \gset
