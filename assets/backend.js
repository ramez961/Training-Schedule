// FORM data layer for the live owner dashboard and member photos.
// Account and password recovery still use the preview data below.
(() => {
  'use strict';


  const projectUrl = 'https://bpzyecaavzdfxxceqwwh.supabase.co';
  const photoBucket = 'form-progress-photos';

  async function read(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async function pages(query) {
    const size = 200;
    const rows = [];
    for (let from = 0; ; from += size) {
      const result = await read(query().range(from, from + size - 1));
      rows.push(...result);
      if (result.length < size) return rows;
    }
  }

  function photos(client, memberId) {
    const bucket = client.storage.from(photoBucket);
    async function withdraw(id) {
      return read(client.rpc('form_withdraw_progress_photo', { photo: id }));
    }
    return {
      list: () => pages(() => client.from('progress_photos')
        .select('id,captured_on,view,object_path').eq('member_id', memberId)
        .is('withdrawn_at', null).order('captured_on', { ascending: false })
        .order('created_at', { ascending: false }).order('id')),
      async download(path, signal) {
        const { session } = await read(client.auth.getSession());
        if (!session) throw new Error('Sign in to view progress photos.');
        const encodedPath = path.split('/').map(encodeURIComponent).join('/');
        const response = await fetch(projectUrl + '/storage/v1/object/authenticated/' + photoBucket + '/' + encodedPath, {
          headers: { apikey: window.formSupabasePublishableKey, Authorization: 'Bearer ' + session.access_token },
          cache: 'no-store', signal
        });
        if (!response.ok) throw new Error('Could not open this private photo.');
        return response.blob();
      },
      async upload(file, view, date) {
        const path = await read(client.rpc('form_register_progress_photo', {
          member: memberId, capture_date: date, photo_view: view, extension: 'jpg'
        }));
        try {
          await read(bucket.upload(path, file, { contentType: 'image/jpeg', cacheControl: '0' }));
        } catch (error) {
          // Registering a path is required before Storage allows an upload.
          const id = path.split('/').at(-1).replace(/\.jpg$/, '');
          try {
            await withdraw(id);
            await read(bucket.remove([path]));
          } catch {
            // A failed cleanup must not overwrite the original upload error.
          }
          throw error;
        }
      },
      async remove(id) {
        const path = await withdraw(id);
        // Withdrawing stops all reads immediately. Report storage cleanup failures separately.
        const { error } = await bucket.remove([path]);
        return { removed: !error };
      }
    };
  }

  function records(client) {
    return {
      list: member => pages(() => client.from('workout_personal_records')
        .select('exercise_id,load,load_unit,recorded_on,exercise:exercises!workout_personal_records_exercise_id_fkey(name)')
        .eq('member_id', member).order('exercise_id')),
      save: ({ assignment, prescription, exercise, load, unit }) =>
        read(client.rpc('form_save_personal_record', {
          assignment, prescription, exercise, recorded_load: load, recorded_unit: unit
        })),
      remove: exercise => read(client.rpc('form_remove_personal_record', { exercise }))
    };
  }

  window.formPhotoBackend = photos;
  window.formRecordBackend = records;
  if (document.body.hasAttribute('data-member-signin')) return;

  let client;
  function connection() {
    if (!client) {
      const key = window.formSupabasePublishableKey;
      if (!window.supabase?.createClient || !key) throw new Error('Could not load the sign-in service.');
      client = window.supabase.createClient(projectUrl, key, {
        auth: { storage: sessionStorage, storageKey: 'form:auth', detectSessionInUrl: false }
      });
    }
    return client;
  }

  const rpc = (name, args) => read(connection().rpc(name, args));
  const signOut = () => read(connection().auth.signOut({ scope: 'local' }));

  async function sessionRole() {
    const { session } = await read(connection().auth.getSession());
    return session ? rpc('form_access_state') : 'signed_out';
  }

  function listTrainingProgress(memberId, sinceDay) {
    return pages(() => connection().from('workout_sessions')
      .select('id,scheduled_on,prescription_snapshot,sets:workout_sets(prescription_id,checked,load,load_unit)')
      .eq('member_id', memberId).neq('state', 'voided').gte('scheduled_on', sinceDay)
      .order('scheduled_on', { ascending: false }).order('id'));
  }

  const training = {
    listTrainingProgress,
    listPersonalRecords: memberId => records(connection()).list(memberId),
    listPrograms: memberId => pages(() => connection().rpc('form_list_coaching_programs', { target_member: memberId }).order('title').order('id')),
    assignProgram: ({ memberId, programId, startDay, weekdays }) => rpc('form_assign_coaching_program', {
      target_member: memberId, target_program: programId, start_day: startDay, weekdays
    }),
    photos: memberId => photos(connection(), memberId),
    signOut
  };

  const trainer = {
    ...training,
    requireTrainer: async () => (await sessionRole()) === 'trainer',
    listMembers: () => pages(() => connection().rpc('form_list_coaching_members').order('last_name').order('first_name').order('id'))
  };

  function ownerBackend() {
    return {
      ...training,
      requireOwner: async () => ({ ok: (await sessionRole()) === 'owner' }),

      async listMembers() {
        const db = connection();
        const now = new Date();
        // Start and end dates are interpreted in each assignment's training time zone.
        const daysByZone = new Map();
        function todayInZone(zone) {
          if (!daysByZone.has(zone)) {
            const parts = new Intl.DateTimeFormat('en', {
              timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
            }).formatToParts(now);
            daysByZone.set(zone, ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-'));
          }
          return daysByZone.get(zone);
        }
        const utcDay = now.toISOString().slice(0, 10);
        const earliest = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
        const latest = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
        const [profiles, roles, memberships, assignments] = await Promise.all([
          pages(() => db.from('profiles').select('id,first_name,last_name,contact_email,phone,birth_date,sex,created_at').order('id')),
          pages(() => db.from('user_roles').select('id,user_id').in('role', ['owner', 'trainer']).order('id')),
          pages(() => db.from('memberships')
            .select('id,member_id,starts_at,ends_at,status,amount_paid,currency,paid_on,payment_method').order('id')),
          pages(() => db.from('program_assignments')
            .select('id,member_id,starts_on,ends_before,training_time_zone,days:training_days(iso_weekday),program:programs!program_assignments_program_id_fkey(title)')
            .lte('starts_on', latest).or('ends_before.is.null,ends_before.gt.' + earliest)
            .order('starts_on', { ascending: false }).order('id'))
        ]);
        const staff = new Set(roles.map(role => role.user_id));
        const members = profiles.filter(profile => !staff.has(profile.id))
          .map(profile => ({ ...profile, memberships: [], program: null }));
        const byMember = new Map(members.map(member => [member.id, member]));
        for (const period of memberships) byMember.get(period.member_id)?.memberships.push(period);
        for (const assignment of assignments) {
          const member = byMember.get(assignment.member_id);
          if (!member || member.program || !assignment.program) continue;
          const today = assignment.training_time_zone ? todayInZone(assignment.training_time_zone) : utcDay;
          if (assignment.starts_on <= today && (!assignment.ends_before || today < assignment.ends_before)) {
            member.program = {
              title: assignment.program.title, starts_on: assignment.starts_on, today,
              weekdays: (assignment.days || []).map(day => day.iso_weekday)
            };
          }
        }
        return members;
      },

      listCompletedWorkouts(sinceIso) {
        return pages(() => connection().from('workout_sessions').select('id,member_id,workout_number,completed_at')
          .eq('state', 'completed').gte('completed_at', sinceIso).order('id'));
      },

      async getMemberContext(memberId) {
        const db = connection();
        const [height, injury] = await Promise.all([
          read(db.from('measurements').select('height_cm').eq('member_id', memberId)
            .not('height_cm', 'is', null).order('measured_on', { ascending: false })
            .order('created_at', { ascending: false }).limit(1).maybeSingle()),
          read(db.from('health_assessments').select('current_injuries,created_at').eq('member_id', memberId)
            .order('created_at', { ascending: false }).order('id').limit(1).maybeSingle())
        ]);
        return { height, injury };
      },

      async listTrainerAccess(memberId) {
        const db = connection();
        const [roles, grants] = await Promise.all([
          pages(() => db.from('user_roles').select('id,user_id').eq('role', 'trainer').order('id')),
          pages(() => db.from('trainer_assignments')
            .select('id,trainer_id,can_view_training,can_view_photos,can_assign_program')
            .eq('member_id', memberId).is('revoked_at', null).order('id'))
        ]);
        const grantsByTrainer = new Map(grants.map(grant => [grant.trainer_id, grant]));
        const records = [];
        for (let from = 0; from < roles.length; from += 100) {
          const ids = roles.slice(from, from + 100).map(role => role.user_id);
          records.push(...await read(db.from('profiles').select('id,first_name,last_name,contact_email').in('id', ids)));
        }
        return records.map(profile => ({ ...profile, grant: grantsByTrainer.get(profile.id) }));
      },

      saveCoachingAccess: ({ trainerId, memberId, enabled, viewPhotos, assignProgram }) =>
        rpc('form_save_coaching_access', {
          trainer: trainerId, member: memberId, enabled, view_photos: viewPhotos, assign_program: assignProgram
        }),

      setTrainerRole: (id, enabled) => rpc('form_set_trainer_role', { trainer: id, enabled }),

      recordMembership({ memberId, endAt, amount, currency, paidOn, method }) {
        return rpc('form_record_membership', {
          member: memberId, end_at: endAt, paid_amount: amount, paid_currency: currency,
          payment_date: paidOn, method
        });
      },

      extendMembership({ periodId, newEndAt, reason }) {
        return rpc('form_extend_membership', { period: periodId, new_end_at: newEndAt, reason });
      },

      setMembershipStatus({ periodId, status, reason }) {
        return rpc('form_set_membership_status', { period: periodId, new_status: status, reason });
      }
    };
  }

  if (document.body.hasAttribute('data-owner-dashboard')) {
    window.FormBackend = { mode: 'live', owner: ownerBackend() };
    return;
  }

  if (document.body.hasAttribute('data-trainer-dashboard')) {
    window.FormBackend = { mode: 'live', trainer };
    return;
  }

  function memberAccount() {
    const client = connection;
    return {
      async getAccount() {
        const { session } = await read(client().auth.getSession());
        if (!session) return null;
        const state = await rpc('form_access_state');
        if (!['active', 'renewal_required'].includes(state)) return { state };
        if (state !== 'active') return { state, email: session.user.email };
        const member = session.user.id;
        const [profile, height] = await Promise.all([
          read(client().from('profiles').select('id,first_name,last_name,contact_email,phone,birth_date,sex').eq('id', member).single()),
          read(client().from('measurements').select('height_cm,measured_on').eq('member_id', member)
            .not('height_cm', 'is', null).order('measured_on', { ascending: false })
            .order('created_at', { ascending: false }).limit(1).maybeSingle())
        ]);
        return { state, email: session.user.email, profile, height };
      },
      saveProfile: (member, fields) => read(client().from('profiles').update(fields).eq('id', member)
        .select('id,first_name,last_name,contact_email,phone,birth_date,sex').single()),
      saveHeight: (member, height, measuredOn) => read(client().from('measurements')
        .insert({ member_id: member, height_cm: height, measured_on: measuredOn })),
      async getInjurySettings() {
        const [notices, prior] = await Promise.all([rpc('form_assessment_notice'), rpc('form_my_latest_injury_note')]);
        return { notice: notices[0], latest: prior[0] };
      },
      saveInjury: (version, text) => rpc('form_submit_health_assessment', {
        notice_version: version, acknowledged: true, answers: { current_injuries: text }
      }),
      records: () => records(client()),
      changePassword: password => read(client().auth.updateUser({ password })),
      signOut
    };
  }

  if (document.body.hasAttribute('data-member-account')) {
    window.FormBackend = { mode: 'live', account: memberAccount() };
    return;
  }

  // Password recovery has its own preview until the Auth redirect is configured.
  const params = new URLSearchParams(location.search);
  const wait = () => new Promise(resolve => setTimeout(resolve, 250));

  window.FormBackend = {
    mode: 'preview',
    auth: {
      // Live: client.auth.resetPasswordForEmail(email, { redirectTo: <site>/reset-password.html })
      async requestPasswordReset(email) {
        await wait();
        if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
      },

      // Live: open reset-password.html with a client that has detectSessionInUrl: true (the
      //   recovery link signs the user in), then client.auth.updateUser({ password }).
      async setNewPassword(password) {
        await wait();
        if (password.length < 8) throw new Error('Use at least 8 characters.');
      },

      // Live: true when the page was opened from a recovery link
      //   (onAuthStateChange event 'PASSWORD_RECOVERY'). Preview: ?mode=update.
      isRecoveryLink() {
        return params.get('mode') === 'update';
      }
    }
  };
})();
