-- The Storage gateway checks the object's metadata before serving an authenticated download.
-- Both operations use the same existing per-photo permission check.
alter policy form_photo_bucket_select_boundary on storage.objects
using (bucket_id <> 'form-progress-photos' or (
  case
    when storage.allow_only_operation('storage.object.get_authenticated')
      or storage.allow_only_operation('object.get_authenticated_info')
      then form_private.can_use_photo_object(name, 'read')
    when storage.allow_only_operation('storage.object.delete_many')
      then form_private.can_use_photo_object(name, 'delete')
    else false
  end
));
