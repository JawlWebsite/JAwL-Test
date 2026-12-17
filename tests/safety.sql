select ok(exists(select 1 from notifications where kind='reward'),'reward notification');
select id as notice from notifications where kind='reward' limit 1 \gset
select ask_review(:c,'photo',:'k','privacy');
select id as req from safety_requests where target=:'k' \gset
select fails(format('select resolve_request(%L,true,''hide'')',:'req'));
select ask_review(:c,'deletion',null,'request review');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(not exists(select 1 from notifications where id=:'notice'),'founder cannot read member notices');
select read_notice(:'notice');
select resolve_request(:'req',true,'privacy');
select ok(not visible_photo(:'k'),'moderator hides proof');
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002"}';
select ok((select read_at is null from notifications where id=:'notice'),'other user cannot mark read');
select read_notice(:'notice');
select ok((select read_at is not null from notifications where id=:'notice'),'owner marks notice read');
