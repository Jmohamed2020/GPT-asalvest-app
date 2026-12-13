-- Preserve historical records. Retire cooperative access to the old tables.
drop policy own on cooperatives;
drop policy visible on cycles;
drop policy own on members;
drop policy intake on members;
drop policy own on animals;
drop policy intake on animals;
drop policy own on weight_logs;
drop policy own on health_insurance_logs;
drop policy own on payouts;
revoke execute on function register_animal(jsonb,jsonb) from authenticated;

-- One versioned document for atomic batches, cost schedules and settlement snapshots.
create table public.feedlot (
 id integer primary key check(id=1),
 revision integer not null default 0,
 herd jsonb check(jsonb_typeof(herd->'animals')='array' and jsonb_typeof(herd->'owners')='array')
);
insert into public.feedlot(id) values (1);
alter table public.feedlot enable row level security;
revoke all on public.feedlot from anon, authenticated;
grant select,update on public.feedlot to authenticated;
grant select on public.feedlot to service_role;
create policy admin_only on public.feedlot for all to authenticated using(public.is_admin()) with check(public.is_admin());
create function public.check_feedlot() returns trigger language plpgsql set search_path='' as $$
declare a jsonb;
begin
 if new.revision<>old.revision+1 or new.herd is null then raise exception 'Invalid revision'; end if;
 if exists(select from jsonb_array_elements(new.herd->'animals') x group by upper(x->>'tag') having count(*)>1) then raise exception 'Duplicate tag'; end if;
 for a in select * from jsonb_array_elements(new.herd->'animals') loop
 if (a->>'advance')::numeric not between 0 and (a->>'entry')::numeric/2 or (a->>'stay')::int not in (90,120)
 or not exists(select from jsonb_array_elements(new.herd->'owners') m where m->>'id'=a->>'owner') then raise exception 'Invalid intake'; end if;
 end loop;
 for a in select * from jsonb_array_elements(old.herd->'animals') x where x ? 'sale' loop
 if not exists(select from jsonb_array_elements(new.herd->'animals') x where x=a) then raise exception 'Settled animal is locked'; end if;
 end loop;
 return new;
end $$;
create trigger validate_feedlot before update on public.feedlot for each row execute function public.check_feedlot();

create table public.member_attempts(phone text primary key, since timestamptz not null, attempts int not null);
alter table public.member_attempts enable row level security;
revoke all on public.member_attempts from anon,authenticated;
create function public.member_attempt(p text) returns boolean language sql security definer set search_path='' as $$
insert into public.member_attempts as a values(p,now(),1)
on conflict(phone) do update set
 attempts=case when a.since<now()-interval '10 minutes' then 1 else a.attempts+1 end,
 since=case when a.since<now()-interval '10 minutes' then now() else a.since end
returning attempts<=8
$$;
revoke all on function public.member_attempt(text) from public,anon,authenticated;
grant execute on function public.member_attempt(text) to service_role;
