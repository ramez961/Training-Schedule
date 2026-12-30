// FORM data layer for the live owner dashboard and member photos.
// Account and password recovery still use the preview data below.
(() => {
  'use strict';


  const projectUrl = 'https://bpzyecaavzdfxxceqwwh.supabase.co';
  const photoBucket = 'form-progress-photos';

  // Members and coaches stay signed in on this device. The owner's sign-in lasts only as long as the tab.
  // A session is always written back to wherever it is already kept.
  const authKey = 'form:auth';
  const deviceStore = () => { try { return window.localStorage; } catch { return null; } };
  const authStore = key => sessionStorage.getItem(key) === null && deviceStore()?.getItem(key) != null ? deviceStore() : sessionStorage;
  window.formSession = {
    storage: {
      getItem: key => authStore(key).getItem(key),
      setItem: (key, value) => authStore(key).setItem(key, value),
      removeItem: key => authStore(key).removeItem(key)
    },
    keepOnDevice(keep) {
      const from = authStore(authKey);
      const to = keep ? deviceStore() : sessionStorage;
      const value = from.getItem(authKey);
      if (!to || from === to || value === null) return;
      try {
        to.setItem(authKey, value);
        from.removeItem(authKey);
      } catch { /* Device storage is full or blocked: the session stays with the tab. */ }
    },
    keepForRole(role) {
      if (['owner', 'owner_mfa_required'].includes(role)) this.keepOnDevice(false);
      else if (['active', 'renewal_required', 'coach'].includes(role)) this.keepOnDevice(true);
    }
  };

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

  function programAssignments(connection) {
    return {
      listPrograms: memberId => pages(() => connection().rpc('form_list_coaching_programs', { target_member: memberId }).order('title').order('id')),
      assignProgram: ({ memberId, programId, startDay, weekdays }) => read(connection().rpc('form_assign_coaching_program', {
        target_member: memberId, target_program: programId, start_day: startDay, weekdays
      }))
    };
  }

  window.formProgramAssignments = client => programAssignments(() => client);
  window.formRecordBackend = records;
  window.formMemberAccount = memberAccount;
  if (document.body.hasAttribute('data-member-signin')) return;

  let client;
  function connection() {
    if (!client) {
      const key = window.formSupabasePublishableKey;
      if (!window.supabase?.createClient || !key) throw new Error('Could not load the sign-in service.');
      client = window.supabase.createClient(projectUrl, key, {
        auth: { storage: window.formSession.storage, storageKey: authKey, detectSessionInUrl: false }
      });
    }
    return client;
  }

  const rpc = (name, args) => read(connection().rpc(name, args));
  const signOut = () => read(connection().auth.signOut({ scope: 'local' }));

  async function sessionRole() {
    const { session } = await read(connection().auth.getSession());
    if (!session) return 'signed_out';
    const role = await rpc('form_access_state');
    window.formSession.keepForRole(role);
    return role;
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
    ...programAssignments(connection),
    listExercises: () => pages(() => connection().from('exercises')
      .select('id,name,demo_reference').is('archived_at', null).order('name').order('id')),
    publishProgram: ({ title, notes, workouts }) => rpc('form_publish_program', {
      program_title: title, program_notes: notes, workouts
    }),
    photos: memberId => photos(connection(), memberId),
    signOut
  };

  const isUuid = value => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

  function ownerBackend() {
    return {
      ...training,
      requireOwner: async () => ({ ok: (await sessionRole()) === 'owner' }),

      async addMember(details) {
        const { data, error } = await connection().functions.invoke('add-member', { body: details });
        if (error || !data?.token || !data?.memberId) {
          const reason = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
          throw new Error(reason?.message || 'Could not add the member. Try again.');
        }
        return data;
      },

      // send: 'email' has Supabase email the member; 'link' returns a one-time token to pass on.
      async sendPasswordLink(memberId, send) {
        const { data, error } = await connection().functions.invoke('member-access', { body: { memberId, send } });
        if (error || !data?.type || (send === 'link' && !data.token)) {
          const reason = error?.context instanceof Response ? await error.context.json().catch(() => null) : null;
          throw new Error(reason?.message || 'Could not send the password link. Try again.');
        }
        return data;
      },

      listWaitingMembers: () => pages(() => connection().rpc('form_members_waiting_for_program').order('id')),

      listPublishedPrograms: () => pages(() => connection().from('programs')
        .select('id,title,notes,exercises:program_exercises(workout_number,workout_title,position,sets,reps_min,reps_max,exercise:exercises!program_exercises_exercise_id_fkey(name))')
        .not('published_at', 'is', null).order('title').order('id')),

      async listCoaches() {
        const db = connection();
        const roles = await pages(() => db.from('user_roles').select('id,user_id').eq('role', 'coach').order('id'));
        if (!roles.length) return [];
        return pages(() => db.from('profiles').select('id,first_name,last_name,contact_email')
          .in('id', roles.map(role => role.user_id)).order('id'));
      },

      setCoachRole: (coach, enabled) => rpc('form_set_coach_role', { coach_id: coach, enabled }),
      setCoachAccess: ({ coach, member, enabled, viewPhotos, assignProgram }) =>
        rpc('form_save_coaching_access', {
          trainer: coach, member, enabled, view_photos: viewPhotos, assign_program: assignProgram
        }),

      // Pass a member ID to load only that member.
      async listMembers(memberId) {
        if (memberId !== undefined && !isUuid(memberId)) return [];
        const db = connection();
        const only = (query, column) => memberId === undefined ? query : query.eq(column, memberId);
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
        const [profiles, roles, memberships, assignments, preferences] = await Promise.all([
          pages(() => only(db.from('profiles').select('id,first_name,last_name,contact_email,phone,birth_date,sex,created_at'), 'id').order('id')),
          pages(() => only(db.from('user_roles').select('id,user_id'), 'user_id').order('id')),
          pages(() => only(db.from('memberships')
            .select('id,member_id,starts_at,ends_at,status,amount_paid,currency,paid_on,payment_method'), 'member_id').order('id')),
          pages(() => only(db.from('program_assignments')
            .select('id,member_id,starts_on,ends_before,training_time_zone,days:training_days(iso_weekday),program:programs!program_assignments_program_id_fkey(id,title)')
            .or('ends_before.is.null,ends_before.gt.' + earliest), 'member_id')
            .order('starts_on', { ascending: false }).order('id')),
          pages(() => only(db.from('member_training_preferences').select('member_id,weekdays'), 'member_id').order('member_id'))
            .catch(error => {
              console.warn('Member training-day preferences could not load.', error?.code);
              return [];
            })
        ]);
        const staff = new Set(roles.map(role => role.user_id));
        const members = profiles.filter(profile => !staff.has(profile.id))
          .map(profile => ({ ...profile, memberships: [], program: null, upcomingProgram: null }));
        const byMember = new Map(members.map(member => [member.id, member]));
        for (const preference of preferences) {
          const member = byMember.get(preference.member_id);
          if (member) member.preferredWeekdays = preference.weekdays;
        }
        for (const period of memberships) byMember.get(period.member_id)?.memberships.push(period);
        for (const assignment of assignments) {
          const member = byMember.get(assignment.member_id);
          if (!member || !assignment.program) continue;
          const today = assignment.training_time_zone ? todayInZone(assignment.training_time_zone) : utcDay;
          if (assignment.ends_before && today >= assignment.ends_before) continue;
          const program = {
            id: assignment.program.id, title: assignment.program.title, starts_on: assignment.starts_on, today,
            weekdays: (assignment.days || []).map(day => day.iso_weekday)
          };
          if (!member.program && assignment.starts_on <= today) member.program = program;
          if (assignment.starts_on > today &&
              (!member.upcomingProgram || assignment.starts_on < member.upcomingProgram.starts_on)) {
            member.upcomingProgram = program;
          }
        }
        return members;
      },

      async listCompletedWorkouts(sinceIso, memberId) {
        if (memberId !== undefined && !isUuid(memberId)) return [];
        return pages(() => {
          const query = connection().from('workout_sessions').select('id,member_id,workout_number,completed_at')
            .eq('state', 'completed').gte('completed_at', sinceIso);
          return (memberId === undefined ? query : query.eq('member_id', memberId)).order('id');
        });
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

      recordMembership({ memberId, endAt, amount, currency, paidOn, method }) {
        return rpc('form_record_membership', {
          member: memberId, end_at: endAt, paid_amount: amount, paid_currency: currency,
          payment_date: paidOn, method
        });
      },

      correctPayment({ periodId, amount, currency, paidOn, method, reason }) {
        return rpc('form_correct_membership_payment', {
          period: periodId, paid_amount: amount, paid_currency: currency, payment_date: paidOn, method, reason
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

  if (document.body.hasAttribute('data-coach-dashboard')) {
    window.FormBackend = { mode: 'live', coach: {
      ...training,
      isCoach: async () => (await sessionRole()) === 'coach',
      listMembers: () => pages(() => connection().rpc('form_list_coaching_members').order('id'))
    } };
    return;
  }

  if (document.body.hasAttribute('data-owner-dashboard')) {
    window.FormBackend = { mode: 'live', owner: ownerBackend() };
    return;
  }

  function memberAccount(supabaseClient) {
    const client = () => supabaseClient;
    const rpc = (name, args) => read(supabaseClient.rpc(name, args));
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
      photos: memberId => photos(client(), memberId),
      changePassword: password => read(client().auth.updateUser({ password }))
    };
  }

})();
