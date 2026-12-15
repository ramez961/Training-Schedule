begin;

create table public.assessment_consents (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  notice_version text not null,
  notice_text text not null,
  created_at timestamptz not null default now(),
  unique (id, member_id)
);
create index form_assessment_consents_member on public.assessment_consents(member_id, created_at desc);

create table public.health_assessments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  consent_id uuid not null unique,
  conditions text not null default '',
  previous_injuries text not null default '',
  current_injuries text not null default '',
  pain_areas text not null default '',
  physical_limitations text not null default '',
  relevant_medications text not null default '',
  other_concerns text not null default '',
  created_at timestamptz not null default now(),
  foreign key (consent_id, member_id) references public.assessment_consents(id, member_id)
);
create index form_health_assessments_member on public.health_assessments(member_id, created_at desc);

create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  measured_on date not null check (isfinite(measured_on)),
  weight_kg numeric check (weight_kg > 0 and weight_kg < 'Infinity'::numeric),
  height_cm numeric check (height_cm > 0 and height_cm < 'Infinity'::numeric),
  body_fat_percent numeric check (body_fat_percent between 0 and 100),
  chest_cm numeric check (chest_cm > 0 and chest_cm < 'Infinity'::numeric),
  waist_cm numeric check (waist_cm > 0 and waist_cm < 'Infinity'::numeric),
  hips_cm numeric check (hips_cm > 0 and hips_cm < 'Infinity'::numeric),
  left_arm_cm numeric check (left_arm_cm > 0 and left_arm_cm < 'Infinity'::numeric),
  right_arm_cm numeric check (right_arm_cm > 0 and right_arm_cm < 'Infinity'::numeric),
  left_thigh_cm numeric check (left_thigh_cm > 0 and left_thigh_cm < 'Infinity'::numeric),
  right_thigh_cm numeric check (right_thigh_cm > 0 and right_thigh_cm < 'Infinity'::numeric),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(weight_kg, height_cm, body_fat_percent, chest_cm, waist_cm, hips_cm,
    left_arm_cm, right_arm_cm, left_thigh_cm, right_thigh_cm) > 0)
);
create index form_measurements_member_date on public.measurements(member_id, measured_on desc);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  captured_on date not null check (isfinite(captured_on)),
  view text not null check (view in ('front', 'back', 'left_side', 'right_side')),
  file_extension text not null check (file_extension in ('jpg', 'png', 'webp')),
  object_path text generated always as (member_id::text || '/' || id::text || '.' || file_extension) stored unique,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create index form_progress_photos_member_date on public.progress_photos(member_id, captured_on desc);

create table public.nutrition_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  logged_on date not null check (isfinite(logged_on)),
  food text not null check (length(btrim(food)) between 1 and 250),
  calories_kcal numeric check (calories_kcal >= 0 and calories_kcal < 'Infinity'::numeric),
  protein_g numeric check (protein_g >= 0 and protein_g < 'Infinity'::numeric),
  carbohydrates_g numeric check (carbohydrates_g >= 0 and carbohydrates_g < 'Infinity'::numeric),
  fat_g numeric check (fat_g >= 0 and fat_g < 'Infinity'::numeric),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index form_nutrition_member_date on public.nutrition_logs(member_id, logged_on desc);

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id),
  logged_on date not null check (isfinite(logged_on)),
  volume_ml integer not null check (volume_ml > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index form_water_member_date on public.water_logs(member_id, logged_on desc);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'assessment_consents', 'health_assessments', 'measurements', 'progress_photos', 'nutrition_logs', 'water_logs'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
  end loop;
  foreach table_name in array array['measurements', 'nutrition_logs', 'water_logs'] loop
    execute format(
      'create trigger form_touch before update on public.%I for each row execute function form_private.touch_updated_at()',
      table_name
    );
    execute format(
      'create policy form_own_progress_write on public.%I for all to authenticated using (form_private.can_manage_own_data(member_id)) with check (form_private.can_manage_own_data(member_id))',
      table_name
    );
  end loop;
end;
$$;

create policy form_consent_owner_read on public.assessment_consents for select to authenticated
using ((select form_private.is_owner()));
create policy form_health_owner_read on public.health_assessments for select to authenticated
using ((select form_private.is_owner()));
create policy form_measurements_read on public.measurements for select to authenticated
using (form_private.can_access_member(member_id, 'measurements'));
create policy form_photos_read on public.progress_photos for select to authenticated
using ((select form_private.is_owner()) or
  (withdrawn_at is null and form_private.can_access_member(member_id, 'photos')));
create policy form_nutrition_read on public.nutrition_logs for select to authenticated
using (form_private.can_access_member(member_id, 'nutrition'));
create policy form_water_read on public.water_logs for select to authenticated
using (form_private.can_access_member(member_id, 'nutrition'));

grant insert (member_id, measured_on, weight_kg, height_cm, body_fat_percent, chest_cm,
  waist_cm, hips_cm, left_arm_cm, right_arm_cm, left_thigh_cm, right_thigh_cm),
  update (measured_on, weight_kg, height_cm, body_fat_percent, chest_cm,
  waist_cm, hips_cm, left_arm_cm, right_arm_cm, left_thigh_cm, right_thigh_cm),
  delete on public.measurements to authenticated;
grant insert (member_id, logged_on, food, calories_kcal, protein_g, carbohydrates_g, fat_g),
  update (logged_on, food, calories_kcal, protein_g, carbohydrates_g, fat_g),
  delete on public.nutrition_logs to authenticated;
grant insert (member_id, logged_on, volume_ml), update (logged_on, volume_ml),
  delete on public.water_logs to authenticated;

create function form_private.current_assessment_notice()
returns table (version text, notice text)
language sql immutable set search_path = '' as $$
  -- Leave submissions disabled until FORM approves the member-facing notice.
  -- An approved follow-up migration will replace this empty result with versioned notice text.
  select null::text, null::text where false;
$$;

create function public.form_assessment_notice()
returns table (version text, notice text)
language sql stable security definer set search_path = '' as $$
  select n.version, n.notice from form_private.current_assessment_notice() n
  where form_private.has_active_membership(auth.uid());
$$;

create function public.form_submit_health_assessment(
  notice_version text, acknowledged boolean, answers jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := auth.uid();
  accepted_version text;
  accepted_notice text;
  new_consent uuid;
  receipt uuid;
begin
  if not form_private.has_active_membership(member_id) then
    raise exception 'Active membership required' using errcode = '42501';
  end if;
  select n.version, n.notice into accepted_version, accepted_notice
  from form_private.current_assessment_notice() n;
  if not found or acknowledged is distinct from true or notice_version is distinct from accepted_version then
    raise exception 'The current assessment notice must be available and acknowledged';
  end if;
  if answers is null or jsonb_typeof(answers) <> 'object' then
    raise exception 'Submit assessment answers as an object';
  end if;
  if exists (
    select 1 from jsonb_each(answers) a
    where a.key not in ('conditions', 'previous_injuries', 'current_injuries', 'pain_areas',
      'physical_limitations', 'relevant_medications', 'other_concerns')
      or jsonb_typeof(a.value) <> 'string' or length(a.value #>> '{}') > 4000
  ) then raise exception 'Invalid assessment field or answer length'; end if;

  insert into public.assessment_consents(member_id, notice_version, notice_text)
  values (member_id, accepted_version, accepted_notice) returning id into new_consent;
  insert into public.health_assessments (
    member_id, consent_id, conditions, previous_injuries, current_injuries, pain_areas,
    physical_limitations, relevant_medications, other_concerns
  ) values (
    member_id, new_consent, coalesce(answers->>'conditions', ''), coalesce(answers->>'previous_injuries', ''),
    coalesce(answers->>'current_injuries', ''), coalesce(answers->>'pain_areas', ''),
    coalesce(answers->>'physical_limitations', ''), coalesce(answers->>'relevant_medications', ''),
    coalesce(answers->>'other_concerns', '')
  ) returning id into receipt;
  return receipt;
end;
$$;

create function public.form_register_progress_photo(member uuid, capture_date date, photo_view text, extension text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  path text;
begin
  if not coalesce(form_private.can_manage_own_data(member), false) then
    raise exception 'Photo upload unavailable' using errcode = '42501';
  end if;
  insert into public.progress_photos(member_id, captured_on, view, file_extension)
  values (member, capture_date, photo_view, extension)
  returning object_path into path;
  return path;
end;
$$;

create function public.form_withdraw_progress_photo(photo uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  path text;
begin
  update public.progress_photos set withdrawn_at = coalesce(withdrawn_at, statement_timestamp())
  where id = photo and form_private.can_manage_own_data(member_id)
  returning object_path into path;
  if not found then raise exception 'Photo unavailable' using errcode = '42501'; end if;
  return path;
end;
$$;

create function form_private.can_use_photo_object(path text, action text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.progress_photos p where p.object_path = path
      and case action
        when 'read' then p.withdrawn_at is null and form_private.can_access_member(p.member_id, 'photos')
        when 'upload' then p.withdrawn_at is null and form_private.can_manage_own_data(p.member_id)
        when 'delete' then p.withdrawn_at is not null and form_private.can_manage_own_data(p.member_id)
        else false
      end
  );
$$;

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values ('form-progress-photos', 'form-progress-photos', false,
  array['image/jpeg', 'image/png', 'image/webp'], 10485760);

-- This restrictive boundary also protects the bucket from broader permissive policies.
create policy form_photo_bucket_select_boundary on storage.objects as restrictive for select to public
using (bucket_id <> 'form-progress-photos' or (
  case
    when storage.allow_only_operation('storage.object.get_authenticated')
      then form_private.can_use_photo_object(name, 'read')
    when storage.allow_only_operation('storage.object.delete_many')
      then form_private.can_use_photo_object(name, 'delete')
    else false
  end
));
create policy form_photo_bucket_insert_boundary on storage.objects as restrictive for insert to public
with check (bucket_id <> 'form-progress-photos' or (
  storage.allow_only_operation('storage.object.upload') and form_private.can_use_photo_object(name, 'upload')
));
create policy form_photo_bucket_update_boundary on storage.objects as restrictive for update to public
using (bucket_id <> 'form-progress-photos') with check (bucket_id <> 'form-progress-photos');
create policy form_photo_bucket_delete_boundary on storage.objects as restrictive for delete to public
using (bucket_id <> 'form-progress-photos' or (
  storage.allow_only_operation('storage.object.delete_many') and form_private.can_use_photo_object(name, 'delete')
));

create policy form_photo_bucket_select on storage.objects for select to authenticated
using (bucket_id = 'form-progress-photos');
create policy form_photo_bucket_insert on storage.objects for insert to authenticated
with check (bucket_id = 'form-progress-photos');
create policy form_photo_bucket_delete on storage.objects for delete to authenticated
using (bucket_id = 'form-progress-photos');

revoke all on function form_private.current_assessment_notice(), form_private.can_use_photo_object(text,text)
  from public, anon, authenticated;
-- The restrictive bucket policies also apply to anonymous Storage requests.
grant usage on schema form_private to anon;
grant execute on function form_private.can_use_photo_object(text,text) to anon, authenticated;
revoke all on function public.form_assessment_notice(), public.form_submit_health_assessment(text,boolean,jsonb),
  public.form_register_progress_photo(uuid,date,text,text), public.form_withdraw_progress_photo(uuid)
  from public, anon, authenticated;
grant execute on function public.form_assessment_notice(), public.form_submit_health_assessment(text,boolean,jsonb),
  public.form_register_progress_photo(uuid,date,text,text), public.form_withdraw_progress_photo(uuid) to authenticated;

commit;
