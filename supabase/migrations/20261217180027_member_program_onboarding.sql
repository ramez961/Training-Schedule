begin;

create table public.member_training_preferences (
  member_id uuid primary key references public.profiles(id),
  weekdays smallint[] not null
);
alter table public.member_training_preferences enable row level security;
revoke all on public.member_training_preferences from public, anon, authenticated;
grant select on public.member_training_preferences to authenticated;
create policy form_read_training_preferences on public.member_training_preferences
for select to authenticated using (member_id = auth.uid() or form_private.is_owner());

create function public.form_my_program_status()
returns table (starts_on date, training_time_zone text, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select a.starts_on, a.training_time_zone,
    a.starts_on <= (statement_timestamp() at time zone a.training_time_zone)::date
  from public.program_assignments a
  where a.member_id = auth.uid()
    and (a.ends_before is null or a.ends_before > (statement_timestamp() at time zone a.training_time_zone)::date)
  order by a.starts_on asc
  limit 1;
$$;

create function public.form_members_waiting_for_program()
returns table (id uuid, login_email text)
language sql stable security definer set search_path = '' as $$
  select p.id, u.email::text
  from public.profiles p join auth.users u on u.id = p.id
  where form_private.is_owner()
    and not exists (select 1 from public.user_roles r where r.user_id = p.id)
    and not exists (
      select 1 from public.program_assignments a
      where a.member_id = p.id
        and (a.ends_before is null or a.ends_before > (statement_timestamp() at time zone a.training_time_zone)::date)
    );
$$;

create function public.form_save_my_training_days(weekdays smallint[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  target uuid;
begin
  if member is null then raise exception 'Sign in to save training days' using errcode = '42501'; end if;
  perform 1 from public.profiles p where p.id = member for update;
  if not found or exists (select 1 from public.user_roles r where r.user_id = member) then
    raise exception 'Member access required' using errcode = '42501';
  end if;
  if weekdays is null or array_ndims(weekdays) is distinct from 1
    or cardinality(weekdays) not between 1 and 7
    or exists (select 1 from unnest(weekdays) as d where d is null or d not between 1 and 7)
    or cardinality(weekdays) <> (select count(distinct d) from unnest(weekdays) as d)
  then raise exception 'Choose at least one training day'; end if;

  insert into public.member_training_preferences(member_id, weekdays)
  values (member, array(select d from unnest(weekdays) d order by d))
  on conflict (member_id) do update set weekdays = excluded.weekdays;

  if form_private.has_active_membership(member) then
    select a.id into target from public.program_assignments a
    where a.member_id = member
      and (a.ends_before is null or a.ends_before > (statement_timestamp() at time zone a.training_time_zone)::date)
    order by a.starts_on asc limit 1;
    if target is not null then perform public.form_set_training_days(target, weekdays); end if;
  end if;
end;
$$;

-- Keep the legacy RPC readable during rollout, without silently creating or resetting assignments.
create or replace function public.form_ensure_standard_assignment()
returns uuid language sql stable security definer set search_path = '' as $$
  select a.id
  from public.program_assignments a
  where a.member_id = auth.uid() and form_private.has_active_membership(a.member_id)
    and daterange(a.starts_on, a.ends_before, '[)') @> (statement_timestamp() at time zone a.training_time_zone)::date
  limit 1;
$$;

revoke all on function public.form_my_program_status(), public.form_members_waiting_for_program(), public.form_save_my_training_days(smallint[]) from public, anon, authenticated;
grant execute on function public.form_my_program_status(), public.form_members_waiting_for_program(), public.form_save_my_training_days(smallint[]) to authenticated;

commit;
