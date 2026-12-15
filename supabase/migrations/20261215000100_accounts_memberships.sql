begin;

create extension if not exists btree_gist with schema extensions;
set local search_path = pg_catalog, public, extensions;
create schema form_private;
revoke all on schema form_private from public, anon, authenticated;
grant usage on schema form_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  first_name text,
  last_name text,
  birth_date date,
  sex text,
  contact_email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  role text not null check (role in ('owner', 'trainer')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create unique index form_one_owner on public.user_roles(role) where role = 'owner';

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'suspended', 'cancelled')),
  amount_paid numeric(12,2) not null check (amount_paid > 0 and amount_paid <> 'NaN'::numeric),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  paid_on date not null check (isfinite(paid_on)),
  payment_method text not null check (length(btrim(payment_method)) between 1 and 80),
  recorded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (isfinite(starts_at) and isfinite(ends_at) and starts_at < ends_at),
  exclude using gist (member_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
    where (status <> 'cancelled')
);
create index form_memberships_member_start on public.memberships(member_id, starts_at desc);
create index form_memberships_recorded_by on public.memberships(recorded_by);

create table public.trainer_assignments (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references public.profiles(id),
  member_id uuid not null references public.profiles(id),
  can_view_training boolean not null default false,
  can_edit_workouts boolean not null default false,
  can_view_measurements boolean not null default false,
  can_view_photos boolean not null default false,
  can_view_nutrition boolean not null default false,
  granted_by uuid not null references public.profiles(id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (trainer_id <> member_id),
  check (not can_edit_workouts or can_view_training),
  check (revoked_at is null or revoked_at >= created_at)
);
create unique index form_one_current_trainer_assignment
  on public.trainer_assignments(trainer_id, member_id) where revoked_at is null;
create index form_trainer_assignments_member on public.trainer_assignments(member_id);
create index form_trainer_assignments_grantor on public.trainer_assignments(granted_by);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  entity_table text not null,
  entity_id uuid not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  previous_values jsonb,
  new_values jsonb,
  reason text,
  created_at timestamptz not null default now(),
  check ((previous_values is not null) = (operation <> 'INSERT')),
  check ((new_values is not null) = (operation <> 'DELETE'))
);
create index form_audit_entity_time on public.audit_logs(entity_table, entity_id, created_at desc);
create index form_audit_actor on public.audit_logs(actor_id);

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.memberships enable row level security;
alter table public.trainer_assignments enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public.profiles, public.user_roles, public.memberships,
  public.trainer_assignments, public.audit_logs from public, anon, authenticated;

create function form_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create function form_private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id) values (new.id);
  return new;
end;
$$;

create trigger form_create_profile after insert on auth.users
for each row execute function form_private.create_profile();
insert into public.profiles(id) select id from auth.users on conflict (id) do nothing;

create function form_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
    and exists (
      select 1 from public.user_roles
      where user_id = auth.uid() and role = 'owner'
    );
$$;

create function form_private.has_active_membership(target_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships
    where member_id = target_member and status = 'active'
      and starts_at <= statement_timestamp() and ends_at > statement_timestamp()
  );
$$;

create function form_private.can_access_member(target_member uuid, permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select form_private.is_owner()
    or (
      auth.uid() is not null and form_private.has_active_membership(target_member)
      and (
        target_member = auth.uid()
        or exists (
          select 1 from public.trainer_assignments a
          join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
          where a.trainer_id = auth.uid() and a.member_id = target_member
            and a.revoked_at is null
            and case permission
              when 'profile' then a.can_view_training
              when 'training' then a.can_view_training
              when 'workout_edit' then a.can_edit_workouts
              when 'measurements' then a.can_view_measurements
              when 'photos' then a.can_view_photos
              when 'nutrition' then a.can_view_nutrition
              else false
            end
        )
      )
    );
$$;

create function form_private.can_manage_own_data(target_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select form_private.is_owner()
    or coalesce(target_member = auth.uid() and form_private.has_active_membership(target_member), false);
$$;

create function form_private.can_read_catalog() returns boolean
language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or form_private.has_active_membership(auth.uid())
    or exists (
      select 1 from public.trainer_assignments a
      join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
      where a.trainer_id = auth.uid() and a.revoked_at is null and a.can_view_training
        and form_private.has_active_membership(a.member_id)
    );
$$;

create function form_private.audit_admin_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_row jsonb;
  new_row jsonb;
begin
  if tg_op <> 'INSERT' then old_row := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_row := to_jsonb(new); end if;
  insert into public.audit_logs (
    actor_id, entity_table, entity_id, operation, previous_values, new_values, reason
  ) values (
    auth.uid(), tg_table_name, coalesce(new_row->>'id', old_row->>'id')::uuid,
    tg_op, old_row, new_row, nullif(current_setting('form.admin_reason', true), '')
  );
  return null;
end;
$$;

create trigger form_profiles_touch before update on public.profiles
for each row execute function form_private.touch_updated_at();
create trigger form_memberships_touch before update on public.memberships
for each row execute function form_private.touch_updated_at();
create trigger form_trainer_assignments_touch before update on public.trainer_assignments
for each row execute function form_private.touch_updated_at();
create trigger form_memberships_audit after insert or update or delete on public.memberships
for each row execute function form_private.audit_admin_change();
create trigger form_roles_audit after insert or update or delete on public.user_roles
for each row execute function form_private.audit_admin_change();
create trigger form_trainer_assignments_audit after insert or update or delete on public.trainer_assignments
for each row execute function form_private.audit_admin_change();

create function public.form_access_state() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return 'signed_out'; end if;
  if form_private.is_owner() then return 'owner'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'owner') then
    return 'owner_mfa_required';
  end if;
  if exists (select 1 from public.trainer_assignments a
    join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
    where a.trainer_id = auth.uid() and a.revoked_at is null
      and form_private.has_active_membership(a.member_id)) then return 'trainer'; end if;
  if form_private.has_active_membership(auth.uid()) then return 'active'; end if;
  return 'renewal_required';
end;
$$;

create function public.form_record_membership(
  member uuid, end_at timestamptz, paid_amount numeric, paid_currency text,
  payment_date date, method text, start_at timestamptz default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  period_id uuid;
  earliest_start timestamptz;
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = member for update;
  if not found then raise exception 'Member profile not found'; end if;

  select greatest(statement_timestamp(), max(ends_at)) into earliest_start
  from public.memberships where member_id = member and status <> 'cancelled';
  if start_at is not null and start_at < earliest_start then
    raise exception 'Choose a start on or after the available membership start (%)', earliest_start;
  end if;

  perform set_config('form.admin_reason', 'Paid membership', true);
  insert into public.memberships (
    member_id, starts_at, ends_at, amount_paid, currency, paid_on, payment_method, recorded_by
  ) values (
    member, coalesce(start_at, earliest_start), end_at, paid_amount, upper(btrim(paid_currency)),
    payment_date, btrim(method), auth.uid()
  ) returning id into period_id;
  return period_id;
end;
$$;

create function public.form_extend_membership(period uuid, new_end_at timestamptz, reason text default null)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  target_member uuid;
  old_end_at timestamptz;
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  select member_id into target_member from public.memberships where id = period;
  if not found then raise exception 'Membership period not found'; end if;
  perform 1 from public.profiles where id = target_member for update;
  select ends_at into old_end_at from public.memberships where id = period and status <> 'cancelled' for update;
  if not found then raise exception 'Cancelled membership periods cannot be extended'; end if;
  if new_end_at is null or not isfinite(new_end_at) or new_end_at <= old_end_at then
    raise exception 'Choose an expiration later than the current expiration';
  end if;
  perform set_config('form.admin_reason', concat_ws(': ', 'Free extension', nullif(btrim(reason), '')), true);
  update public.memberships set ends_at = new_end_at where id = period;
  return new_end_at;
exception when exclusion_violation then
  raise exception 'This extension overlaps another membership period';
end;
$$;

create function public.form_set_membership_status(period uuid, new_status text, reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  target_member uuid;
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if new_status is null or new_status not in ('active', 'suspended', 'cancelled')
    or nullif(btrim(reason), '') is null then raise exception 'Choose a valid status and give a reason'; end if;
  select member_id into target_member from public.memberships where id = period;
  if not found then raise exception 'Membership period not found'; end if;
  perform 1 from public.profiles where id = target_member for update;
  perform set_config('form.admin_reason', btrim(reason), true);
  update public.memberships set status = new_status
  where id = period and status <> 'cancelled' and status <> new_status;
  if not found then raise exception 'Status is unchanged or the period has been cancelled'; end if;
end;
$$;

create function public.form_correct_membership_payment(
  period uuid, paid_amount numeric, paid_currency text, payment_date date, method text, reason text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if nullif(btrim(reason), '') is null then raise exception 'Give a reason for correcting the payment'; end if;
  perform set_config('form.admin_reason', btrim(reason), true);
  update public.memberships
  set amount_paid = paid_amount, currency = upper(btrim(paid_currency)),
      paid_on = payment_date, payment_method = btrim(method)
  where id = period;
  if not found then raise exception 'Membership period not found'; end if;
end;
$$;

create policy form_profiles_read on public.profiles for select to authenticated
using (form_private.can_access_member(id, 'profile'));
create policy form_profiles_update on public.profiles for update to authenticated
using (form_private.can_manage_own_data(id)) with check (form_private.can_manage_own_data(id));
create policy form_roles_owner_read on public.user_roles for select to authenticated
using ((select form_private.is_owner()));
create policy form_memberships_owner_read on public.memberships for select to authenticated
using ((select form_private.is_owner()));
create policy form_assignments_owner_read on public.trainer_assignments for select to authenticated
using ((select form_private.is_owner()));
create policy form_audit_owner_read on public.audit_logs for select to authenticated
using ((select form_private.is_owner()));

grant select on public.profiles, public.user_roles, public.memberships, public.trainer_assignments,
  public.audit_logs to authenticated;
grant update (first_name, last_name, birth_date, sex, contact_email, phone) on public.profiles to authenticated;

revoke all on all functions in schema form_private from public, anon, authenticated;
grant execute on function form_private.is_owner(), form_private.can_access_member(uuid, text),
  form_private.can_manage_own_data(uuid), form_private.can_read_catalog() to authenticated;
revoke all on function public.form_access_state(),
  public.form_record_membership(uuid,timestamptz,numeric,text,date,text,timestamptz),
  public.form_extend_membership(uuid,timestamptz,text),
  public.form_set_membership_status(uuid,text,text),
  public.form_correct_membership_payment(uuid,numeric,text,date,text,text) from public, anon, authenticated;
grant execute on function public.form_access_state(),
  public.form_record_membership(uuid,timestamptz,numeric,text,date,text,timestamptz),
  public.form_extend_membership(uuid,timestamptz,text),
  public.form_set_membership_status(uuid,text,text),
  public.form_correct_membership_payment(uuid,numeric,text,date,text,text) to authenticated;

commit;
