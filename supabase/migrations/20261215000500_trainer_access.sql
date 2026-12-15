begin;

create function public.form_set_trainer_role(trainer uuid, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not form_private.is_owner() then raise exception 'Owner access required' using errcode = '42501'; end if;
  if enabled is null then raise exception 'Specify whether to enable the trainer role'; end if;
  perform 1 from public.profiles where id = trainer for update;
  if not found then raise exception 'Trainer profile not found'; end if;

  perform set_config('form.admin_reason', 'Trainer role changed', true);
  if enabled then
    insert into public.user_roles (user_id, role) values (trainer, 'trainer')
    on conflict (user_id, role) do nothing;
  else
    update public.trainer_assignments set revoked_at = statement_timestamp()
    where trainer_id = trainer and revoked_at is null;
    delete from public.user_roles where user_id = trainer and role = 'trainer';
  end if;
end;
$$;

create function public.form_set_trainer_assignment(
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
    update public.trainer_assignments set revoked_at = statement_timestamp()
    where trainer_id = trainer and member_id = member and revoked_at is null
    returning id into assignment_id;
    return assignment_id;
  end if;

  insert into public.trainer_assignments (
    trainer_id, member_id, can_view_training, can_edit_workouts,
    can_view_measurements, can_view_photos, can_view_nutrition, granted_by
  ) values (trainer, member, view_training, edit_workouts, view_measurements, view_photos, view_nutrition, auth.uid())
  on conflict (trainer_id, member_id) where revoked_at is null do update
  set can_view_training = excluded.can_view_training, can_edit_workouts = excluded.can_edit_workouts,
      can_view_measurements = excluded.can_view_measurements, can_view_photos = excluded.can_view_photos,
      can_view_nutrition = excluded.can_view_nutrition, granted_by = excluded.granted_by
  returning id into assignment_id;
  return assignment_id;
end;
$$;

create function public.form_trainer_member_name(target_member uuid)
returns table (first_name text, last_name text)
language sql stable security definer set search_path = '' as $$
  select p.first_name, p.last_name
  from public.profiles p
  where p.id = target_member
    and form_private.has_active_membership(p.id)
    and exists (
      select 1
      from public.trainer_assignments a
      join public.user_roles r on r.user_id = a.trainer_id and r.role = 'trainer'
      where a.trainer_id = auth.uid() and a.member_id = p.id
        and a.revoked_at is null and a.can_view_training
    );
$$;

revoke all on function public.form_trainer_member_name(uuid) from public, anon, authenticated;
grant execute on function public.form_trainer_member_name(uuid) to authenticated;

revoke all on function public.form_set_trainer_role(uuid,boolean),
  public.form_set_trainer_assignment(uuid,uuid,boolean,boolean,boolean,boolean,boolean)
  from public, anon, authenticated;
grant execute on function public.form_set_trainer_role(uuid,boolean),
  public.form_set_trainer_assignment(uuid,uuid,boolean,boolean,boolean,boolean,boolean)
  to authenticated;

commit;
