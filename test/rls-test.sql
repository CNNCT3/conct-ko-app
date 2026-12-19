\set ON_ERROR_STOP 0
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','ceo@x'),('00000000-0000-0000-0000-000000000002','emp@x'),
 ('00000000-0000-0000-0000-000000000003','ll1@x'),('00000000-0000-0000-0000-000000000004','ll2@x'),('00000000-0000-0000-0000-000000000005','new@x');
select email, role from profiles order by email;
insert into landlords(id,name,fee) values ('10000000-0000-0000-0000-000000000001','Ada',10),('10000000-0000-0000-0000-000000000002','Ben',12);
insert into properties(id,address,service,landlord_id) values ('20000000-0000-0000-0000-000000000001','1 A St','Short-let','10000000-0000-0000-0000-000000000001'),('20000000-0000-0000-0000-000000000002','2 B St','Vacant property','10000000-0000-0000-0000-000000000002');
insert into property_money values ('20000000-0000-0000-0000-000000000001',150,null);
insert into bookings(id,property_id,guest,check_in,check_out) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Gina','2026-12-20','2026-12-23');
insert into booking_money values ('30000000-0000-0000-0000-000000000001',450);
insert into transactions(amount,landlord_id,property_id) values (450,'10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001'),(99,'10000000-0000-0000-0000-000000000002',null);
insert into leads(name) values ('Lead1');
update profiles set role='employee' where email='emp@x';
update profiles set role='landlord', landlord_id='10000000-0000-0000-0000-000000000001' where email='ll1@x';
update profiles set role='landlord', landlord_id='10000000-0000-0000-0000-000000000002' where email='ll2@x';
set role authenticated;
\echo === CEO
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
select (select count(*) from properties) p,(select count(*) from landlords) l,(select count(*) from transactions) tx,(select count(*) from leads) le,(select count(*) from profiles) pr,(select count(*) from booking_money) bm;
\echo === EMPLOYEE
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
select (select count(*) from properties) p,(select count(*) from landlords) l,(select count(*) from transactions) tx,(select count(*) from leads) le,(select count(*) from profiles) pr,(select count(*) from booking_money) bm,(select count(*) from property_money) pm,(select count(*) from bookings) b;
insert into jobs(title,property_id) values ('emp job','20000000-0000-0000-0000-000000000002');
update profiles set role='ceo' where id='00000000-0000-0000-0000-000000000002';
delete from properties where id='20000000-0000-0000-0000-000000000002';
select count(*) as props_after_delete_attempt from properties;
\echo === LANDLORD 1
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
select (select string_agg(address,',') from properties) p,(select string_agg(name,',') from landlords) l,(select sum(amount) from transactions) tx,(select count(*) from leads) le,(select count(*) from profiles) pr,(select sum(total) from booking_money) bm,(select count(*) from bookings) b,(select count(*) from jobs) j;
insert into jobs(title,property_id) values ('leak','20000000-0000-0000-0000-000000000001');
insert into jobs(title,property_id) values ('not mine','20000000-0000-0000-0000-000000000002');
insert into jobs(title,property_id,status) values ('sneaky','20000000-0000-0000-0000-000000000001','Done');
update properties set address='hacked';
select count(*) jobs_seen from jobs;
\echo === LANDLORD 2
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000004';
select (select string_agg(address,',') from properties) p,(select sum(amount) from transactions) tx,(select count(*) from bookings) b,(select count(*) from jobs) j;
\echo === PENDING
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000005';
select (select count(*) from properties) p,(select count(*) from jobs) j,(select count(*) from profiles) pr;
update profiles set role='ceo' where id='00000000-0000-0000-0000-000000000005';
update profiles set full_name='New Person' where id='00000000-0000-0000-0000-000000000005';
select role, full_name from profiles;
\echo === CEO cannot remove last CEO
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
update profiles set role='employee' where id='00000000-0000-0000-0000-000000000001';
reset role;
select title, status, reported_by is not null as has_reporter from jobs;
