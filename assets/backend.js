// FORM data layer for owner.html, account.html and reset-password.html.
//
// PREVIEW MODE: every function below returns SAMPLE data kept in memory, so
// the pages can be designed and tested without the live project. Nothing here
// talks to Supabase yet. Each function says which table, RPC or auth call it
// should use. Replace the bodies and set `mode` to 'live'; the pages only depend
// on the function names and the shapes documented here.
// See HANDOFF.md → "Connecting the new pages to Supabase".
(() => {
  'use strict';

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

  function memberStart(member) {
    const live = member.memberships.filter(p => p.status !== 'cancelled');
    const latest = live.reduce((max, p) => Math.max(max, Date.parse(p.ends_at)), 0);
    return new Date(Math.max(now().getTime(), latest));
  }

  window.FormBackend = {
    mode: 'preview',

    owner: {
      // Live: client.rpc('form_access_state') must return 'owner' (owner role + MFA, aal2).
      // Otherwise send the user to signin.html.
      async requireOwner() {
        await wait(120);
        return { ok: true };
      },

      // Live: client.from('profiles').select(`id, first_name, last_name, contact_email, phone, created_at,
      //   memberships(id, starts_at, ends_at, status, amount_paid, currency, paid_on, payment_method),
      //   program_assignments(starts_on, ends_before, program:programs(title))`)
      // then drop staff (user_roles owner/trainer) and map the current assignment to
      // `program: { title, starts_on } | null`. RLS already lets the owner read these.
      async listMembers() {
        await wait();
        return clone(members);
      },

      // Live: client.from('workout_sessions').select('member_id, workout_number, completed_at')
      //   .eq('state', 'completed').gte('completed_at', sinceIso)
      async listCompletedWorkouts(sinceIso) {
        await wait(150);
        return clone(workouts.filter(w => w.completed_at >= sinceIso));
      },

      // Live: client.rpc('form_record_membership', { member, end_at, paid_amount, paid_currency,
      //   payment_date, method }). The server starts the period at max(now, latest end).
      async recordMembership({ memberId, endAt, amount, currency, paidOn, method }) {
        await wait();
        const member = members.find(m => m.id === memberId);
        if (!member) throw new Error('Member profile not found');
        const start = memberStart(member);
        if (!(Date.parse(endAt) > start.getTime())) throw new Error('A renewal must end after the latest membership ends.');
        if (!(amount > 0)) throw new Error('Enter the amount received.');
        const period = {
          id: periodId(members.indexOf(member), member.memberships.length + 1),
          starts_at: iso(start), ends_at: iso(endAt), status: 'active',
          amount_paid: Number(amount), currency: currency.toUpperCase(), paid_on: paidOn, payment_method: method.trim()
        };
        member.memberships.push(period);
        return period.id;
      },

      // Live: client.rpc('form_extend_membership', { period, new_end_at, reason })
      async extendMembership({ periodId, newEndAt, reason }) {
        await wait();
        const member = members.find(m => m.memberships.some(p => p.id === periodId));
        const period = member?.memberships.find(p => p.id === periodId);
        if (!period || period.status === 'cancelled') throw new Error('Cancelled membership periods cannot be extended');
        if (!(Date.parse(newEndAt) > Date.parse(period.ends_at))) throw new Error('Choose an expiration later than the current expiration');
        const overlaps = member.memberships.some(p => p !== period && p.status !== 'cancelled'
          && Date.parse(p.starts_at) < Date.parse(newEndAt) && Date.parse(p.ends_at) > Date.parse(period.starts_at));
        if (overlaps) throw new Error('This extension overlaps another membership period');
        period.ends_at = iso(newEndAt);
        period.extension_reason = reason || '';
        return period.ends_at;
      },

      // Live: client.rpc('form_set_membership_status', { period, new_status, reason })
      async setMembershipStatus({ periodId, status, reason }) {
        await wait();
        if (!reason?.trim()) throw new Error('Choose a valid status and give a reason');
        const period = members.flatMap(m => m.memberships).find(p => p.id === periodId);
        if (!period || period.status === 'cancelled' || period.status === status) {
          throw new Error('Status is unchanged or the period has been cancelled');
        }
        period.status = status;
      }
    },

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
