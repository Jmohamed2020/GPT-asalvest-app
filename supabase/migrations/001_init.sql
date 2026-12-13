create table cooperatives(id uuid primary key default gen_random_uuid(), name text unique not null, county text, contact_person text, phone text);
create table profiles(id uuid primary key references auth.users on delete cascade, role text not null, cooperative_id uuid references cooperatives,
check ((role='asalvest_admin' and cooperative_id is null) or (role='cooperative_user' and cooperative_id is not null)));
alter table profiles enable row level security;
revoke all on profiles from anon, authenticated;
grant select on profiles to authenticated;
create policy self on profiles for select to authenticated using(id=auth.uid());
create function public.is_admin() returns boolean language sql stable as $$
select exists(select from public.profiles where id=auth.uid() and role='asalvest_admin') $$;
create function public.my_coop() returns uuid language sql stable as $$
select cooperative_id from public.profiles where id=auth.uid() $$;

create table members(id uuid primary key default gen_random_uuid(), cooperative_id uuid not null references cooperatives,
full_name text not null, phone_mpesa text not null check(phone_mpesa ~ '^(0|[+]?254)[17][0-9]{8}$'),
national_or_member_id text not null, gender text not null check(gender in ('Male','Female')),
is_youth_under_35 boolean not null, created_at timestamptz default now(), unique(id,cooperative_id),unique(cooperative_id,national_or_member_id));
create table cycles(id uuid primary key default gen_random_uuid(), name text unique not null,start_date date not null,
length_days int not null default 90 check(length_days>0), planned_head_count int not null check(planned_head_count>0),
target_adg_kg numeric(7,3) not null default .95 check(target_adg_kg>0),
default_entry_price_ksh numeric(10,2) not null default 140 check(default_entry_price_ksh>0),
expected_sale_price_ksh numeric(10,2) not null default 238 check(expected_sale_price_ksh>0),
member_share_pct numeric not null default .70 check(member_share_pct=.70),
asalvest_share_pct numeric not null default .30 check(asalvest_share_pct=.30),
mortality_provision_pct numeric not null default .02 check(mortality_provision_pct between 0 and 1),
status text not null default 'Open' check(status in ('Open','Closed')));
create table animals(id uuid primary key default gen_random_uuid(),tag_id text unique not null check(tag_id=upper(trim(tag_id)) and tag_id<>''),
cycle_id uuid not null references cycles, cooperative_id uuid not null references cooperatives,member_id uuid not null,
foreign key(member_id,cooperative_id) references members(id,cooperative_id),
breed text not null, sex_class text not null,entry_date date not null,entry_weight_kg numeric(8,2) not null check(entry_weight_kg>0),
entry_buy_price_ksh numeric(10,2) not null check(entry_buy_price_ksh>0),
entry_value_ksh numeric generated always as (round(entry_weight_kg*entry_buy_price_ksh,2)) stored,
paid_at_entry boolean not null default false,advance_amount_ksh numeric(14,2) not null default 0,
check(advance_amount_ksh between 0 and entry_value_ksh and paid_at_entry=(advance_amount_ksh>0)),
status text not null default 'Active' check(status in ('Active','Sold','Died')),photo_url text check(length(photo_url)<1500000 and photo_url ~ '^data:image/(jpeg|png|webp);base64,'),notes text);
create index herd on animals(cycle_id,cooperative_id);
create table weight_logs(id uuid primary key default gen_random_uuid(),animal_id uuid not null references animals,
cycle_day int not null check(cycle_day in(14,28,42,56,70,84)),weigh_date date not null,weight_kg numeric(8,2) not null check(weight_kg>0), unique(animal_id,cycle_day));
create table health_insurance_logs(id uuid primary key default gen_random_uuid(),animal_id uuid not null references animals,
log_type text not null check(log_type in ('Vaccine','Treatment','Insurance','Mortality')),log_date date not null,title text not null,details text,
cost_ksh numeric(14,2) default 0 check(cost_ksh>=0),takaful_policy_no text,claim_status text check(claim_status in ('Active','Claim Filed','Settled')),
insured_value numeric(14,2) check(insured_value>=0),claim_payout numeric(14,2) check(claim_payout>=0));
create table cycle_costs(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references cycles,cost_date date not null,
category text not null,description text not null,amount_ksh numeric(14,2) not null check(amount_ksh>0),paid_by_mpesa_ref text, notes text);
create table payouts(id uuid primary key default gen_random_uuid(),animal_id uuid not null unique references animals,sale_date date not null,
final_weight_kg numeric(8,2) not null check(final_weight_kg>0),actual_sale_price_ksh numeric(14,2) not null check(actual_sale_price_ksh>0),
allocated_cost_ksh numeric not null,cost_items jsonb not null,gross_profit_ksh numeric not null, member_share_ksh numeric not null,asalvest_share_ksh numeric not null,total_payout_due_ksh numeric not null,
mpesa_ref text, is_paid boolean not null default false,check(not is_paid or length(trim(coalesce(mpesa_ref,'')))>0));
create table recoveries(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references cycles,received date not null, description text not null, amount numeric(14,2) not null check(amount>0));
create table message_logs(id uuid primary key default gen_random_uuid(),cycle_id uuid not null references cycles,recipient_phone text, recipient_name text,tag_id text,
channel text check(channel in ('SMS','WhatsApp')),message_body text,status text check(status in ('Sent','Failed','Sandbox Preview')),sent_at timestamptz default now());

-- Keep the original allocation when a later payment is recorded.
create function settle() returns trigger language plpgsql set search_path=public as $$
declare a animals; heads int;
begin
if tg_op='UPDATE' then
 if old.is_paid or (to_jsonb(new)-'mpesa_ref'-'is_paid')<>(to_jsonb(old)-'mpesa_ref'-'is_paid') then raise exception 'Sale is locked'; end if;
 return new;
end if;
select * into strict a from animals where id=new.animal_id for update;
if a.status<>'Active' or new.sale_date<a.entry_date then raise exception 'Check animal status and sale date'; end if;
select count(*) into heads from animals where cycle_id=a.cycle_id;
select round(coalesce(sum(cost),0)/heads,2),coalesce(jsonb_object_agg(category,round(cost/heads,2)),'{}') into new.allocated_cost_ksh,new.cost_items
from (select category,sum(amount_ksh) cost from cycle_costs where cycle_id=a.cycle_id group by category) x;
new.gross_profit_ksh:=new.actual_sale_price_ksh-a.entry_value_ksh-new.allocated_cost_ksh;
new.member_share_ksh:=round(greatest(0,new.gross_profit_ksh)*.70,2);
new.asalvest_share_ksh:=greatest(0,new.gross_profit_ksh)-new.member_share_ksh;
new.total_payout_due_ksh:=a.entry_value_ksh-a.advance_amount_ksh+new.member_share_ksh;
update animals set status='Sold' where id=a.id;
return new;
end $$;
create trigger sale before insert or update on payouts for each row execute function settle();
create function mortality() returns trigger language plpgsql set search_path=public as $$
begin
if new.log_type='Mortality' then
 update animals set status='Died' where id=new.animal_id and status='Active' and entry_date<=new.log_date;
 if not found then raise exception 'Check animal status and incident date'; end if;
end if;
return new;
end $$;
create trigger death after insert on health_insurance_logs for each row execute function mortality();

do $$
declare t text;
begin
foreach t in array array['cooperatives','cycles','members','animals','weight_logs','health_insurance_logs','cycle_costs','recoveries','payouts','message_logs'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from anon,authenticated',t);
 execute format('grant select,insert,update on %I to authenticated',t);
 execute format('create policy management on %I for all to authenticated using(public.is_admin()) with check(public.is_admin())',t);
end loop;
end $$;
create policy own on cooperatives for select to authenticated using(id=my_coop());
create policy visible on cycles for select to authenticated using(my_coop() is not null);
create policy own on members for select to authenticated using(cooperative_id=my_coop());
create policy intake on members for insert to authenticated with check(cooperative_id=my_coop());
create policy own on animals for select to authenticated using(cooperative_id=my_coop());
create policy intake on animals for insert to authenticated with check(cooperative_id=my_coop() and status='Active' and exists(select from cycles where id=cycle_id and status='Open'));
create policy own on weight_logs for select to authenticated using(exists(select from animals where id=animal_id and cooperative_id=my_coop()));
create policy own on health_insurance_logs for select to authenticated using(exists(select from animals where id=animal_id and cooperative_id=my_coop()));
create policy own on payouts for select to authenticated using(exists(select from animals where id=animal_id and cooperative_id=my_coop()));

-- Invoker permissions keep both inserts under the signed-in user's RLS.
create function register_animal(animal jsonb, owner_details jsonb) returns uuid
language plpgsql security invoker set search_path=public as $$
declare a animals; owner_id uuid; new_id uuid;
begin
 a:=jsonb_populate_record(null::animals,animal);
 owner_id:=a.member_id;
 if owner_id is null then
  insert into members(cooperative_id,full_name,phone_mpesa,national_or_member_id,gender,is_youth_under_35)
  values(a.cooperative_id,owner_details->>'full_name',owner_details->>'phone_mpesa',owner_details->>'national_or_member_id',
    owner_details->>'gender',(owner_details->>'is_youth_under_35')::boolean) returning id into owner_id;
 end if;
 insert into animals(tag_id,cycle_id,cooperative_id,member_id,breed,sex_class,entry_date,entry_weight_kg,entry_buy_price_ksh,paid_at_entry,advance_amount_ksh,photo_url,notes)
 values(a.tag_id,a.cycle_id,a.cooperative_id,owner_id,a.breed,a.sex_class,a.entry_date,a.entry_weight_kg,a.entry_buy_price_ksh,a.paid_at_entry,a.advance_amount_ksh,a.photo_url,a.notes)
 returning id into new_id;
 return new_id;
end $$;
revoke execute on function register_animal(jsonb,jsonb) from public;
grant execute on function register_animal(jsonb,jsonb) to authenticated;
