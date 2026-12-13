insert into cooperatives(name,county) values ('Garissa Coop A','Garissa'),('Garissa Coop B','Garissa') on conflict do nothing;
insert into cycles(name,start_date,planned_head_count) values ('Cycle 1',current_date-28,50) on conflict do nothing;
insert into members(cooperative_id,full_name,phone_mpesa,national_or_member_id,gender,is_youth_under_35)
select id,'Abdi Hassan','0700000000','DEMO01','Male',true from cooperatives where name='Garissa Coop A' on conflict do nothing;
insert into animals(tag_id,cycle_id,cooperative_id,member_id,breed,sex_class,entry_date,entry_weight_kg,entry_buy_price_ksh)
select 'G-001',c.id,m.cooperative_id,m.id,'Somali Boran','Bull',c.start_date,300,140 from cycles c,members m join cooperatives o on m.cooperative_id=o.id where c.name='Cycle 1' and o.name='Garissa Coop A' and m.national_or_member_id='DEMO01' on conflict do nothing;
insert into weight_logs(animal_id,cycle_day,weigh_date,weight_kg) select id,d,entry_date+d,300+d from animals cross join (values(14),(28)) x(d) where tag_id='G-001' on conflict do nothing;
