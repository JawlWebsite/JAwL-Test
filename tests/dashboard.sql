begin;
\set c '''00000000-0000-0000-0000-000000000001'''
set role authenticated;
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000002","aal":"aal2"}';
select fails(format('select founder_dashboard(%L)',:c));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal1"}';
select fails(format('select founder_dashboard(%L)',:c));
set request.jwt.claims='{"sub":"10000000-0000-0000-0000-000000000007","aal":"aal2"}';
select ok(founder_dashboard(:c)#>>'{counts,issued}'='10','founder issuance figure');
select ok(jsonb_array_length(founder_dashboard(:c)->'branches')=1,'founder branch isolation');
rollback;
