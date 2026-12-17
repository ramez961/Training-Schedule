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

  window.formPhotoBackend = photos;
  if (document.body.hasAttribute('data-member-signin')) return;

  function ownerBackend() {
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
    return {
      async requireOwner() {
        const data = await read(connection().auth.getSession());
        if (!data?.session) return { ok: false };
        return { ok: (await rpc('form_access_state')) === 'owner' };
      },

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
          pages(() => db.from('profiles').select('id,first_name,last_name,contact_email,phone,created_at').order('id')),
          pages(() => db.from('user_roles').select('id,user_id').in('role', ['owner', 'trainer']).order('id')),
          pages(() => db.from('memberships')
            .select('id,member_id,starts_at,ends_at,status,amount_paid,currency,paid_on,payment_method').order('id')),
          pages(() => db.from('program_assignments')
            .select('id,member_id,starts_on,ends_before,training_time_zone,program:programs!program_assignments_program_id_fkey(title)')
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
            member.program = { title: assignment.program.title, starts_on: assignment.starts_on };
          }
        }
        return members;
      },

      listCompletedWorkouts(sinceIso) {
        return pages(() => connection().from('workout_sessions').select('id,member_id,workout_number,completed_at')
          .eq('state', 'completed').gte('completed_at', sinceIso).order('id'));
      },

      listTrainingProgress(memberId, sinceDay) {
        return pages(() => connection().from('workout_sessions')
          .select('id,scheduled_on,prescription_snapshot,sets:workout_sets(prescription_id,checked,load,load_unit)')
          .eq('member_id', memberId).neq('state', 'voided').gte('scheduled_on', sinceDay)
          .order('scheduled_on', { ascending: false }).order('id'));
      },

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
      },

      photos: memberId => photos(connection(), memberId),
      signOut: () => read(connection().auth.signOut({ scope: 'local' }))
    };
  }

  if (document.body.hasAttribute('data-owner-dashboard')) {
    window.FormBackend = { mode: 'live', owner: ownerBackend() };
    return;
  }

  const DAY = 86400000;
  const now = () => new Date();
  const iso = date => new Date(date).toISOString();
  const dayKey = date => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const clone = value => JSON.parse(JSON.stringify(value));
  const wait = (ms = 250) => new Promise(resolve => setTimeout(resolve, ms));
  const params = new URLSearchParams(location.search);

  // ---- Sample data (deterministic, relative to today) -------------------
  function seeded(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rand = seeded(20261215);
  const pick = list => list[Math.floor(rand() * list.length)];
  const FIRST = ['Lina', 'Omar', 'Maya', 'Karim', 'Sara', 'Jad', 'Rita', 'Tarek', 'Nour', 'Hadi', 'Yara', 'Ziad',
    'Dana', 'Fadi', 'Lea', 'Rami', 'Joy', 'Elie', 'Tala', 'Sami', 'Mira', 'Nadim', 'Hiba', 'Ali', 'Rana', 'Georges',
    'Aya', 'Wael', 'Christa', 'Bilal', 'Reem', 'Marc', 'Zeina', 'Khaled', 'Perla', 'Hassan'];
  const PLANS = [
    { days: 30, amount: 40 }, { days: 30, amount: 40 }, { days: 30, amount: 40 },
    { days: 90, amount: 110 }, { days: 90, amount: 110 }, { days: 365, amount: 400 }
  ];
  const METHODS = ['Cash', 'Cash', 'Card', 'Bank transfer'];

  // Unique UUID-shaped id per membership period: member number + period number.
  const periodId = (memberIndex, n) =>
    `10000000-0000-4000-8000-${String(memberIndex + 1).padStart(6, "0")}${String(n).padStart(6, "0")}`;
  const members = [];
  const workouts = [];
  FIRST.forEach((first, index) => {
    const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
    const joined = now().getTime() - Math.floor(14 + rand() * 380) * DAY;
    const member = {
      id,
      first_name: first,
      last_name: `${String.fromCharCode(65 + Math.floor(rand() * 26))}.`,
      contact_email: `member${index + 1}@example.com`,
      phone: '',
      created_at: iso(joined),
      memberships: [],
      program: index % 9 === 4 ? null : { title: 'FORM Original Program', starts_on: dayKey(joined) }
    };
    // A few profiles never paid, to show the "No membership" state.
    if (index % 12 !== 7) {
      let start = joined;
      const keepRenewing = rand();
      for (let guard = 0; guard < 30; guard++) {
        const plan = pick(PLANS);
        const end = start + plan.days * DAY;
        member.memberships.push({
          id: periodId(index, member.memberships.length + 1),
          starts_at: iso(start), ends_at: iso(end), status: 'active',
          amount_paid: plan.amount, currency: 'USD', paid_on: dayKey(start), payment_method: pick(METHODS)
        });
        if (end > now().getTime() || rand() > keepRenewing + 0.1) break;
        start = end;
      }
    }
    // Completed workouts on days the member had access.
    const habit = 0.12 + rand() * 0.5;
    for (let back = 120; back >= 0; back--) {
      const day = now().getTime() - back * DAY;
      const covered = member.memberships.some(p => Date.parse(p.starts_at) <= day && Date.parse(p.ends_at) > day);
      if (!covered || rand() > habit) continue;
      const at = new Date(day);
      at.setHours(6 + Math.floor(rand() * 15), Math.floor(rand() * 60), 0, 0);
      if (at > now()) continue;
      workouts.push({ member_id: id, workout_number: 1 + Math.floor(rand() * 5), completed_at: iso(at) });
    }
    members.push(member);
  });

  const self = {
    email: 'you@example.com',
    role: params.get('role') === 'owner' ? 'owner' : 'member',
    mfa_enabled: params.get('role') === 'owner',
    profile: {
      id: members[0].id, first_name: members[0].first_name, last_name: 'Sample', contact_email: 'you@example.com',
      phone: '', birth_date: null, sex: null
    },
    preferences: { weight_unit: 'kg' }
  };

  window.FormBackend = {
    mode: 'preview',

    account: {
      // Live: client.auth.getUser() (email, factors), client.rpc('form_access_state') (role),
      //   client.from('profiles').select('*').eq('id', user.id).single(),
      //   client.from('memberships').select(...).eq('member_id', user.id).
      //   Note: memberships RLS currently lets only the owner read them. A member
      //   reading their own periods needs a new policy (owner decision).
      async getAccount() {
        await wait();
        const mine = members[0];
        return clone({ ...self, memberships: mine.memberships });
      },

      // Live: client.from('profiles').update({ first_name, last_name, birth_date, sex, contact_email, phone })
      //   .eq('id', user.id). These six columns are the ones members may update.
      async updateProfile(fields) {
        await wait();
        Object.assign(self.profile, fields);
        return clone(self.profile);
      },

      // Live: client.auth.updateUser({ password }). Supabase may require a recent sign-in
      //   (reauthentication); surface its error message if so.
      async changePassword({ newPassword }) {
        await wait();
        if (newPassword.length < 8) throw new Error('Use at least 8 characters.');
      },

      // Live: no column exists yet. Options: a preferences column on profiles, or keep
      //   it per device. Owner decision; preview keeps it in memory.
      async savePreferences(preferences) {
        await wait();
        Object.assign(self.preferences, preferences);
        return clone(self.preferences);
      },

      // Live: client.auth.signOut({ scope: 'global' })
      async signOutEverywhere() { await wait(); },

      // Live: client.auth.signOut({ scope: 'local' })
      async signOut() { await wait(80); },

      // Live: gather the member's own rows (profiles, workout_sessions with workout_sets,
      //   measurements, nutrition_logs, water_logs) and return them as one object.
      async exportMyData() {
        await wait();
        return { exported_at: iso(now()), account: clone(self), workouts: clone(workouts.filter(w => w.member_id === members[0].id)) };
      },

      // Live: nothing exists yet. Needs an owner decision: a deletion_requests table,
      //   an email to the club, or a Supabase Edge Function. Preview only records it.
      async requestDeletion({ reason }) {
        await wait();
        self.deletion_requested_at = iso(now());
        self.deletion_reason = reason || '';
      }
    },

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
