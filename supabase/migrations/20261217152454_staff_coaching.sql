begin;

alter table public.trainer_assignments
  add column can_assign_program boolean not null default false,
  add constraint form_trainer_program_requires_training check (not can_assign_program or can_view_training);

create or replace function public.form_access_state() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return 'signed_out'; end if;
  if form_private.is_owner() then return 'owner'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'owner') then
    return 'owner_mfa_required';
  end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'trainer') then
    return 'trainer';
  end if;
  if form_private.has_active_membership(auth.uid()) then return 'active'; end if;
  return 'renewal_required';
end;
$$;

create function form_private.can_assign_coaching_program(target_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or (
    form_private.has_active_membership(target_member)
    and exists (
      select 1 from public.trainer_assignments a
      join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
      where a.trainer_id = auth.uid() and a.member_id = target_member and a.revoked_at is null
        and a.can_view_training and a.can_assign_program
    )
  );
$$;

create or replace function public.form_set_trainer_assignment(
  trainer uuid, member uuid, view_training boolean, edit_workouts boolean,
  view_measurements boolean, view_photos boolean, view_nutrition boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  assignment_id uuid;
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = trainer for update;
  if not found or not exists (select 1 from public.user_roles where user_id = trainer and role = 'trainer') then
    raise exception 'Enable the trainer role before granting access';
  end if;
  if num_nonnulls(view_training, edit_workouts, view_measurements, view_photos, view_nutrition) <> 5 then
    raise exception 'Specify each trainer permission';
  end if;
  perform set_config('form.admin_reason', 'Trainer permissions changed', true);
  if not (view_training or edit_workouts or view_measurements or view_photos or view_nutrition) then
    update public.trainer_assignments set revoked_at = statement_timestamp(), can_assign_program = false
    where trainer_id = trainer and member_id = member and revoked_at is null
    returning id into assignment_id;
    return assignment_id;
  end if;
  insert into public.trainer_assignments (
    trainer_id, member_id, can_view_training, can_edit_workouts,
    can_view_measurements, can_view_photos, can_view_nutrition, granted_by
  ) values (trainer, member, view_training, edit_workouts, view_measurements, view_photos, view_nutrition, auth.uid())
  on conflict (trainer_id, member_id) where revoked_at is null do update
  set can_view_training = excluded.can_view_training,
      can_assign_program = trainer_assignments.can_assign_program and excluded.can_view_training,
      can_edit_workouts = excluded.can_edit_workouts,
      can_view_measurements = excluded.can_view_measurements,
      can_view_photos = excluded.can_view_photos,
      can_view_nutrition = excluded.can_view_nutrition,
      granted_by = excluded.granted_by
  returning id into assignment_id;
  return assignment_id;
end;
$$;

create function public.form_save_coaching_access(
  trainer uuid, member uuid, enabled boolean, view_photos boolean, assign_program boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if num_nonnulls(enabled, view_photos, assign_program) <> 3 or trainer = member then
    raise exception 'Choose a trainer, a member, and permissions';
  end if;
  perform 1 from public.profiles where id = trainer for update;
  if not found or not exists (select 1 from public.user_roles where user_id = trainer and role = 'trainer') then
    raise exception 'Choose a registered trainer account';
  end if;
  perform 1 from public.profiles where id = member for update;
  if not found or exists (select 1 from public.user_roles where user_id = member) then
    raise exception 'Choose a member account';
  end if;
  perform set_config('form.admin_reason', 'Dashboard coaching access changed', true);
  if not enabled then
    update public.trainer_assignments a
    set can_view_training = false, can_view_photos = false, can_assign_program = false,
        revoked_at = case when a.can_edit_workouts or a.can_view_measurements or a.can_view_nutrition
          then null else statement_timestamp() end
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

create function public.form_list_coaching_members()
returns table (
  id uuid, first_name text, last_name text, can_view_photos boolean, can_assign_program boolean,
  program_title text, program_start date, training_days smallint[], training_day date
) language sql stable security definer set search_path = '' as $$
  select p.id, p.first_name, p.last_name, a.can_view_photos, a.can_assign_program,
    current_program.title, current_program.starts_on, current_program.days,
    (statement_timestamp() at time zone coalesce(current_program.training_time_zone, 'Asia/Beirut'))::date
  from public.trainer_assignments a
  join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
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

create function public.form_list_coaching_programs(target_member uuid)
returns table (id uuid, title text, workouts integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, count(distinct e.workout_number)::integer
  from public.programs p join public.program_exercises e on e.program_id = p.id
  where p.published_at is not null and form_private.can_assign_coaching_program(target_member)
  group by p.id, p.title
  order by p.title, p.id;
$$;

create function public.form_assign_coaching_program(
  target_member uuid, target_program uuid, start_day date, weekdays smallint[]
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  prior public.program_assignments%rowtype;
  chosen_zone text;
  next_start date;
  new_assignment uuid;
begin
  if not form_private.can_assign_coaching_program(target_member) then
    raise exception 'Program assignment access required for this member' using errcode = '42501';
  end if;
  perform 1 from public.profiles where id = target_member for update;
  if not found or not form_private.can_assign_coaching_program(target_member) then
    raise exception 'Program assignment access required for this member' using errcode = '42501';
  end if;
  if not form_private.is_owner() then
    perform 1 from public.trainer_assignments a
    where a.trainer_id = auth.uid() and a.member_id = target_member and a.revoked_at is null
      and a.can_view_training and a.can_assign_program
    for share;
    if not found or not form_private.can_assign_coaching_program(target_member) then
      raise exception 'Program assignment access required for this member' using errcode = '42501';
    end if;
  end if;
  if weekdays is null or array_ndims(weekdays) is distinct from 1
    or cardinality(weekdays) not between 1 and 7
    or exists (select 1 from unnest(weekdays) d where d is null or d not between 1 and 7)
    or cardinality(weekdays) <> (select count(distinct d) from unnest(weekdays) d)
  then raise exception 'Choose at least one training day'; end if;

  select a.* into prior from public.program_assignments a
  where a.member_id = target_member and daterange(a.starts_on, a.ends_before, '[)') @> start_day
  for update;
  chosen_zone := coalesce(prior.training_time_zone, 'Asia/Beirut');
  if start_day is null or not isfinite(start_day)
    or start_day < (statement_timestamp() at time zone chosen_zone)::date
  then raise exception 'Choose today or a future training date'; end if;

  select min(a.starts_on) into next_start from public.program_assignments a
    where a.member_id = target_member and a.starts_on > start_day;
  if prior.id is not null then
    next_start := least(prior.ends_before, next_start);
    if prior.starts_on = start_day and not prior.is_standard_fallback then
      raise exception 'An existing program starts that day. Choose a later date.';
    end if;
    if exists (select 1 from public.workout_sessions s
      where s.assignment_id = prior.id and s.scheduled_on >= start_day and s.state <> 'voided')
      or exists (select 1 from public.workout_calendar_skips s
        where s.assignment_id = prior.id and s.restored_on > start_day)
    then raise exception 'Choose a date after the member''s existing workouts or schedule adjustments'; end if;
    if not prior.is_standard_fallback then
      update public.program_assignments set ends_before = start_day where id = prior.id;
    end if;
  end if;

  insert into public.program_assignments(program_id, member_id, starts_on, ends_before, training_time_zone)
  values (target_program, target_member, start_day, next_start, chosen_zone)
  returning id into new_assignment;
  insert into public.training_days(assignment_id, iso_weekday)
  select new_assignment, d from unnest(weekdays) d;
  return new_assignment;
end;
$$;

revoke all on function form_private.can_assign_coaching_program(uuid) from public, anon, authenticated;
revoke all on function public.form_save_coaching_access(uuid,uuid,boolean,boolean,boolean),
  public.form_list_coaching_members(), public.form_list_coaching_programs(uuid),
  public.form_assign_coaching_program(uuid,uuid,date,smallint[]) from public, anon, authenticated;
grant execute on function public.form_save_coaching_access(uuid,uuid,boolean,boolean,boolean),
  public.form_list_coaching_members(), public.form_list_coaching_programs(uuid),
  public.form_assign_coaching_program(uuid,uuid,date,smallint[]) to authenticated;

commit;
