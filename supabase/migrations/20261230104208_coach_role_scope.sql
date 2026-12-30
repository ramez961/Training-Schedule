begin;

alter table public.user_roles drop constraint form_staff_roles;
select set_config('form.admin_reason', 'Replace Admin with assigned-member Coach access', true);
update public.user_roles set role = 'coach' where role = 'admin';
alter table public.user_roles add constraint form_staff_roles check (role in ('owner', 'coach'));

create or replace function form_private.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'owner');
$$;

create or replace function public.form_can_add_members()
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner();
$$;

create or replace function public.form_access_state()
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return 'signed_out'; end if;
  if form_private.is_owner() then return 'owner'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'coach') then
    return 'coach';
  end if;
  if form_private.has_active_membership(auth.uid()) then return 'active'; end if;
  return 'renewal_required';
end;
$$;

create function form_private.has_coach_access(target_member uuid, permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.has_active_membership(target_member) and exists (
    select 1
    from public.trainer_assignments a
    join public.user_roles r on r.user_id = a.trainer_id and r.role = 'coach'
    where a.trainer_id = auth.uid() and a.member_id = target_member
      and a.revoked_at is null and a.can_view_training
      and case permission
        when 'training' then true
        when 'photos' then a.can_view_photos
        when 'assign_program' then a.can_assign_program
        else false
      end
  );
$$;

create or replace function form_private.can_access_member(target_member uuid, permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner()
    or coalesce(target_member = auth.uid() and form_private.has_active_membership(target_member), false)
    or form_private.has_coach_access(target_member, permission);
$$;

create or replace function form_private.can_assign_coaching_program(target_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or form_private.has_coach_access(target_member, 'assign_program');
$$;

create function public.form_set_coach_role(coach_id uuid, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if enabled is null then raise exception 'Choose whether to enable the coach role'; end if;
  perform 1 from public.profiles where id = coach_id for update;
  if not found or exists (select 1 from public.user_roles where user_id = coach_id and role = 'owner') then
    raise exception 'Choose an existing account other than the owner';
  end if;
  perform set_config('form.admin_reason', 'Owner changed coach role', true);
  if enabled then
    insert into public.user_roles (user_id, role) values (coach_id, 'coach')
    on conflict (user_id, role) do nothing;
  else
    update public.trainer_assignments set revoked_at = statement_timestamp()
    where trainer_id = coach_id and revoked_at is null;
    delete from public.user_roles where user_id = coach_id and role = 'coach';
  end if;
end;
$$;

create or replace function public.form_save_coaching_access(
  trainer uuid, member uuid, enabled boolean, view_photos boolean, assign_program boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if num_nonnulls(enabled, view_photos, assign_program) <> 3 or trainer = member then
    raise exception 'Choose a coach, a member, and permissions';
  end if;
  perform 1 from public.profiles where id = trainer for update;
  if not found or not exists (select 1 from public.user_roles where user_id = trainer and role = 'coach') then
    raise exception 'Choose a Coach account';
  end if;
  perform 1 from public.profiles where id = member for update;
  if not found or exists (select 1 from public.user_roles where user_id = member) then
    raise exception 'Choose a member account';
  end if;
  perform set_config('form.admin_reason', 'Dashboard coaching access changed', true);
  if not enabled then
    update public.trainer_assignments a
    set can_view_training = false, can_view_photos = false, can_assign_program = false,
        revoked_at = statement_timestamp()
    where a.trainer_id = trainer and a.member_id = member and a.revoked_at is null;
    return;
  end if;
  insert into public.trainer_assignments(
    trainer_id, member_id, can_view_training, can_view_photos, can_assign_program, granted_by
  ) values (trainer, member, true, view_photos, assign_program, auth.uid())
  on conflict (trainer_id, member_id) where revoked_at is null do update
  set can_view_training = true, can_view_photos = excluded.can_view_photos,
      can_assign_program = excluded.can_assign_program, granted_by = excluded.granted_by;
end;
$$;

create or replace function public.form_list_coaching_members()
returns table (
  id uuid, first_name text, last_name text, can_view_photos boolean, can_assign_program boolean,
  program_title text, program_start date, training_days smallint[], training_day date
) language sql stable security definer set search_path = '' as $$
  select p.id, p.first_name, p.last_name, a.can_view_photos, a.can_assign_program,
    current_program.title, current_program.starts_on, current_program.days,
    (statement_timestamp() at time zone coalesce(current_program.training_time_zone, 'Asia/Beirut'))::date
  from public.trainer_assignments a
  join public.user_roles r on r.user_id = a.trainer_id and r.role = 'coach'
  join public.profiles p on p.id = a.member_id
  left join lateral (
    select v.title, pa.starts_on, pa.training_time_zone,
      array(select d.iso_weekday from public.training_days d
        where d.assignment_id = pa.id order by d.iso_weekday) as days
    from public.program_assignments pa
    join public.programs v on v.id = pa.program_id
    where pa.member_id = p.id and daterange(pa.starts_on, pa.ends_before, '[)') @>
      (statement_timestamp() at time zone pa.training_time_zone)::date
    order by pa.starts_on desc limit 1
  ) current_program on true
  where a.trainer_id = auth.uid() and a.revoked_at is null and a.can_view_training
    and form_private.has_active_membership(p.id);
$$;

revoke all on function form_private.has_coach_access(uuid,text) from public, anon, authenticated;
revoke all on function public.form_set_coach_role(uuid,boolean),
  public.form_save_coaching_access(uuid,uuid,boolean,boolean,boolean), public.form_list_coaching_members()
  from public, anon, authenticated;
grant execute on function public.form_set_coach_role(uuid,boolean),
  public.form_save_coaching_access(uuid,uuid,boolean,boolean,boolean), public.form_list_coaching_members()
  to authenticated;
grant select on public.trainer_assignments to authenticated;

commit;
