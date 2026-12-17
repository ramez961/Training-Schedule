begin;

create or replace function public.form_access_state() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return 'signed_out'; end if;
  if form_private.is_owner() then return 'owner'; end if;
  if exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'owner') then
    return 'owner_mfa_required';
  end if;
  if form_private.has_active_membership(auth.uid()) then return 'active'; end if;
  return 'renewal_required';
end;
$$;

create or replace function form_private.can_access_member(target_member uuid, permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner()
    or coalesce(target_member = auth.uid() and form_private.has_active_membership(target_member), false);
$$;

create or replace function form_private.can_read_catalog()
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner() or form_private.has_active_membership(auth.uid());
$$;

create or replace function form_private.can_assign_coaching_program(target_member uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select form_private.is_owner();
$$;

-- Preserve trainer assignment history while retiring delegated coaching access.
select set_config('form.admin_reason', 'Separate trainer role retired', true);
update public.trainer_assignments
set revoked_at = statement_timestamp(), can_assign_program = false
where revoked_at is null;
delete from public.user_roles where role = 'trainer';
alter table public.user_roles
  add constraint form_owner_role_only check (role = 'owner');

revoke select on public.trainer_assignments from public, anon, authenticated;
revoke execute on function
  public.form_set_trainer_role(uuid,boolean),
  public.form_set_trainer_assignment(uuid,uuid,boolean,boolean,boolean,boolean,boolean),
  public.form_trainer_member_name(uuid),
  public.form_save_coaching_access(uuid,uuid,boolean,boolean,boolean),
  public.form_list_coaching_members()
  from public, anon, authenticated;

commit;
