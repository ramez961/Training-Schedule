(() => {
  'use strict';

  const projectUrl = 'https://bpzyecaavzdfxxceqwwh.supabase.co';
  const byId = id => document.getElementById(id);
  const form = byId('sign-in');
  const retry = byId('retry');
  const signOut = byId('sign-out');
  const memberSignOut = byId('member-sign-out');
  const memberPhotos = byId('member-photos');
  const checklist = byId('member-checklist');
  const error = byId('error');
  const password = byId('password');
  const signInButton = form.querySelector('button');
  const ownerMfa = byId('owner-mfa');
  const mfaForm = byId('verify-mfa');
  const enrollButton = byId('enroll-mfa');
  const mfaSetup = byId('mfa-setup');
  const device = byId('mfa-device');
  const code = byId('mfa-code');
  const activation = byId('activate-membership');
  const assignProgram = byId('assign-member-program');
  const activationResult = byId('activation-result');
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let pendingFactor;
  byId('end-help').textContent = `Access ends at midnight after this date in ${timeZone}.`;
  let client;
  let programRequest;
  let photoAccess;

  const screens = {
    service_error: ['Member sign-in', 'The sign-in service is unavailable.'],
    signed_out: ['Member sign-in', 'Use the email and password you set for FORM.'],
    checking: ['Member sign-in', 'Checking your session…'],
    renewal_required: ['Renewal required', 'Contact FORM Athletic Club to activate or renew your membership.'],
    active: ['Your training checklist', 'Loading your workouts…'],
    owner: ['Activate membership', 'Record an in-person payment and set the last day of access. An early renewal starts when the current period ends.'],
    owner_mfa_required: ['Two-step verification', 'Use an authenticator app to verify your owner login.'],
    trainer: ['Trainer signed in', 'The trainer area is coming soon.'],
    unavailable: ['Access check unavailable', 'Check again to see your membership status.']
  };

  function show(state, message = '') {
    const [title, description] = screens[state];
    byId('title').textContent = title;
    byId('description').textContent = description;
    form.hidden = state !== 'signed_out';
    ownerMfa.hidden = state !== 'owner_mfa_required';
    if (ownerMfa.hidden) clearMfa();
    activation.hidden = assignProgram.hidden = state !== 'owner';
    if (assignProgram.hidden) {
      assignProgram.open = false;
      byId('assign-program-form').reset();
      byId('assignment-result').hidden = true;
    }
    if (activation.hidden) {
      activation.reset();
      activationResult.textContent = '';
      activationResult.hidden = true;
    } else {
      byId('payment-date').value = localDay(new Date());
    }
    programRequest?.abort();
    showMemberChecklist(false);
    retry.hidden = !['renewal_required', 'unavailable', 'active'].includes(state) || !client;
    signOut.hidden = !client || ['service_error', 'signed_out', 'checking'].includes(state);
    error.textContent = message;
    error.hidden = !message;
    document.querySelector('.card').setAttribute('aria-busy', String(state === 'checking'));
  }

  async function checkAccess() {
    show('checking');
    try {
      const { data, error: failure } = await client.rpc('form_access_state');
      if (failure || !Object.hasOwn(screens, data) || ['service_error', 'checking'].includes(data)) {
        show('unavailable', 'FORM could not verify access. Try again or sign out.');
        return;
      }
      show(data);
      if (data === 'owner_mfa_required') await loadMfa();
      if (data === 'active') await loadMemberProgram();
      if (data === 'owner') openRequestedProgramForm();
    } catch {
      show('unavailable', 'FORM could not verify access. Try again or sign out.');
    }
  }

  function assignmentDay(date, zone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type).value).join('-');
  }

  function showMemberChecklist(visible) {
    const authView = byId('main');
    byId('brand-styles').disabled = visible;
    byId('signin-styles').disabled = visible;
    byId('checklist-styles').media = visible ? 'all' : 'not all';
    authView.hidden = visible;
    checklist.hidden = !visible;
    memberSignOut.hidden = !visible;
    memberPhotos.hidden = !visible;
    if (!visible) photoAccess = undefined;
    document.querySelector('.skip-link').hash = visible ? 'member-checklist' : 'main';
    if (!visible) checklist.replaceChildren();
  }

  async function loadMemberProgram() {
    const request = new AbortController();
    const { signal } = request;
    programRequest = request;
    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (signal.aborted) return;
      const memberId = sessionData?.session?.user?.id;
      if (sessionError || !memberId) throw new Error('Session unavailable');

      const now = new Date();
      const dayMs = 86400000;
      const earliest = assignmentDay(new Date(now.getTime() - dayMs), 'UTC');
      const latest = assignmentDay(new Date(now.getTime() + dayMs), 'UTC');
      const findCurrent = async () => {
        const { data, error: failure } = await client.from('program_assignments')
          .select(`id, program_id, starts_on, ends_before, training_time_zone, days:training_days(iso_weekday),
            program:programs(title, notes, workouts:program_exercises(
              id, workout_number, position, workout_title, warmup, sets, reps_min, reps_max,
              notes, exercise:exercises!program_exercises_exercise_id_fkey(name, demo_reference)
            ))`)
          .eq('member_id', memberId)
          .lte('starts_on', latest)
          .or(`ends_before.is.null,ends_before.gt.${earliest}`)
          .order('starts_on', { ascending: false })
          .abortSignal(signal);
        if (failure) throw failure;
        return data.find(row => {
          const today = assignmentDay(now, row.training_time_zone);
          return row.starts_on <= today && (row.ends_before === null || today < row.ends_before);
        });
      };
      let assignment = await findCurrent();
      if (signal.aborted) return;
      const standardNeedsDays = assignment?.program?.title === 'FORM Original Five-Day Program'
        && assignment.days.map(day => day.iso_weekday).sort().join(',') !== '1,2,4,5,6';
      if (!assignment || standardNeedsDays) {
        const { error: failure } = await client.rpc('form_ensure_standard_assignment').abortSignal(signal);
        if (failure) throw failure;
        assignment = await findCurrent();
      }
      if (signal.aborted) return;
      if (!assignment?.program?.workouts.length) throw new Error('Program unavailable');
      const today = () => assignmentDay(new Date(), assignment.training_time_zone);
      checklist.replaceChildren(byId('checklist-template').content.cloneNode(true));
      await window.mountFormWorkout({ root: checklist, client, assignment, memberId, today, signal });
      if (!signal.aborted) {
        photoAccess = { backend: window.formPhotoBackend(client, memberId), signal, today };
        showMemberChecklist(true);
      }
    } catch {
      if (signal.aborted) return;
      checklist.replaceChildren();
      byId('description').textContent = 'Your workout could not be loaded.';
      setError('Try again to load your training checklist.');
    }
  }

  function openRequestedProgramForm() {
    const member = sessionStorage.getItem('form:owner-program-member');
    if (!member) return;
    sessionStorage.removeItem('form:owner-program-member');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(member)) return;
    byId('program-member-id').value = member;
    assignProgram.open = true;
    byId('program-choice').focus();
  }

  memberPhotos.addEventListener('click', () => {
    if (photoAccess) {
      window.FormProgressPhotos.openMemberDialog(checklist, photoAccess.backend, photoAccess.signal, photoAccess.today);
    }
  });

  function setError(message) {
    error.textContent = message;
    error.hidden = !message;
  }

  function clearMfa() {
    pendingFactor = undefined;
    code.value = '';
    byId('mfa-qr').removeAttribute('src');
    byId('mfa-qr').hidden = true;
    byId('mfa-secret').textContent = '';
    mfaSetup.hidden = true;
    mfaForm.hidden = true;
    enrollButton.hidden = true;
    device.replaceChildren();
  }

  async function loadMfa() {
    clearMfa();
    const { data, error: failure } = await client.auth.mfa.listFactors();
    if (failure) throw failure;
    const factors = data.totp.filter(factor => factor.status === 'verified');
    for (const [index, factor] of factors.entries()) {
      const option = document.createElement('option');
      option.value = factor.id;
      option.textContent = factor.friendly_name || `Authenticator ${index + 1}`;
      device.append(option);
    }
    byId('mfa-device-label').hidden = device.hidden = !factors.length;
    enrollButton.hidden = factors.length > 0;
    mfaForm.hidden = !factors.length;
  }

  enrollButton.addEventListener('click', async () => {
    if (ownerMfa.hidden || enrollButton.disabled) return;
    enrollButton.disabled = signOut.disabled = true;
    setError('');
    try {
      const { data: existing, error: listError } = await client.auth.mfa.listFactors();
      if (listError) throw listError;
      if (existing.totp.some(factor => factor.status === 'verified')) {
        await loadMfa();
        return;
      }
      // Discard abandoned FORM enrollments before generating a new setup key.
      for (const factor of existing.all) {
        if (factor.factor_type !== 'totp' || factor.status !== 'unverified'
          || factor.friendly_name !== 'FORM Owner') continue;
        const { error: removeError } = await client.auth.mfa.unenroll({ factorId: factor.id });
        if (removeError) throw removeError;
      }
      const { data, error: failure } = await client.auth.mfa.enroll({
        factorType: 'totp', friendlyName: 'FORM Owner', issuer: 'FORM Athletic Club'
      });
      if (failure) throw failure;
      pendingFactor = data.id;
      const qr = byId('mfa-qr');
      if (data.totp.qr_code?.startsWith('data:image/svg+xml')) {
        qr.src = data.totp.qr_code;
        qr.hidden = false;
      }
      byId('mfa-secret').textContent = data.totp.secret;
      mfaSetup.hidden = mfaForm.hidden = false;
      enrollButton.hidden = true;
      code.focus();
    } catch {
      setError('Could not set up the authenticator. Try again.');
    } finally {
      enrollButton.disabled = signOut.disabled = false;
    }
  });

  mfaForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = mfaForm.querySelector('button');
    const factorId = pendingFactor || device.value;
    if (ownerMfa.hidden || button.disabled || !factorId || !/^[0-9]{6}$/.test(code.value)) return;
    button.disabled = signOut.disabled = true;
    setError('');
    try {
      const { error: failure } = await client.auth.mfa.challengeAndVerify({ factorId, code: code.value });
      if (failure) throw failure;
      await checkAccess();
    } catch {
      setError('Verification failed. Enter the current code from your authenticator app.');
      code.focus();
    } finally {
      code.value = '';
      button.disabled = signOut.disabled = false;
    }
  });

  function localDay(date) {
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function endOfAccessDate(value) {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 1);
    return date;
  }

  activation.addEventListener('submit', async event => {
    event.preventDefault();
    const button = activation.querySelector('button');
    if (activation.hidden || button.disabled) return;
    setError('');
    activationResult.hidden = true;
    const endAt = endOfAccessDate(byId('membership-end').value);
    if (!Number.isFinite(endAt.getTime()) || endAt.getTime() <= Date.now()) {
      setError('Choose a last day of access that has not ended.');
      return;
    }
    const method = byId('payment-method').value.trim();
    if (!method) {
      setError('Enter a payment method.');
      return;
    }
    const endTimestamp = endAt.toISOString().replace(/^\+0*/, '');
    button.disabled = signOut.disabled = true;
    try {
      const { data, error: failure } = await client.rpc('form_record_membership', {
        member: byId('member-id').value.trim(),
        end_at: endTimestamp,
        paid_amount: Number(byId('paid-amount').value),
        paid_currency: byId('paid-currency').value.trim().toUpperCase(),
        payment_date: byId('payment-date').value,
        method
      });
      if (failure?.code === '42501') {
        await checkAccess();
        setError('Owner access is required to activate a membership.');
      } else if (failure?.code === '23P01' || failure?.code === '23514') {
        setError('Check the expiry and payment details. A renewal must end after the latest membership ends.');
      } else if (failure?.message === 'Member profile not found') {
        setError('No member matches that UID. Check Authentication → Users.');
      } else if (failure || !data) {
        setError('Could not confirm the payment was recorded. Check Memberships before retrying.');
      } else {
        activation.reset();
        byId('payment-date').value = localDay(new Date());
        activationResult.textContent = 'Payment and membership recorded. The member can check their access again.';
        activationResult.hidden = false;
      }
    } catch {
      setError('Could not confirm the payment was recorded. Check Memberships before retrying.');
    } finally {
      button.disabled = signOut.disabled = false;
    }
  });

  async function loadPublishedPrograms() {
    const choice = byId('program-choice');
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Choose a program';
    choice.replaceChildren(placeholder);
    const { data, error: failure } = await client.from('programs')
      .select('id, title').not('published_at', 'is', null).order('title');
    if (assignProgram.hidden) return;
    if (failure) {
      setError('Could not load published programs. Reopen Assign a program to try again.');
      return;
    }
    for (const program of data) {
      const option = document.createElement('option');
      option.value = program.id;
      option.textContent = program.title;
      choice.append(option);
    }
  }

  assignProgram.addEventListener('toggle', () => {
    if (!assignProgram.open || assignProgram.hidden) return;
    byId('program-start').value ||= localDay(new Date());
    loadPublishedPrograms().catch(() => setError('Could not load published programs.'));
  });

  byId('assign-program-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    const result = byId('assignment-result');
    if (assignProgram.hidden || button.disabled) return;
    result.hidden = true;
    button.disabled = signOut.disabled = true;
    setError('');
    try {
      const { error: failure } = await client.from('program_assignments').insert({
        member_id: byId('program-member-id').value.trim(),
        program_id: byId('program-choice').value,
        starts_on: byId('program-start').value,
        training_time_zone: byId('program-zone').value.trim()
      });
      if (failure) {
        if (failure.code === '23P01') {
          setError('This date overlaps an existing assignment. The current program was kept.');
        } else if (failure.code === '23503') {
          setError('Check that the member UID belongs to a FORM profile.');
        } else {
          setError('Could not assign the program. Check the member, date and time zone.');
        }
      } else {
        result.textContent = 'Program assigned. The member can click Check again to load it.';
        result.hidden = false;
      }
    } catch {
      setError('Could not confirm the assignment. Check program_assignments before retrying.');
    } finally {
      button.disabled = signOut.disabled = false;
    }
  });

  async function start() {
    const key = window.formSupabasePublishableKey;
    if (!window.supabase?.createClient || !key) {
      show('service_error', 'Could not load the sign-in service. Check your connection and reload the page.');
      return;
    }
    try {
      client = window.supabase.createClient(projectUrl, key, {
        auth: {
          storage: sessionStorage,
          storageKey: 'form:auth',
          detectSessionInUrl: false
        }
      });
      const { data, error: failure } = await client.auth.getSession();
      if (failure) {
        show('unavailable', 'FORM could not restore your session. Try again or sign out.');
      } else if (data.session) {
        await checkAccess();
      } else {
        show('signed_out');
      }
    } catch {
      client = undefined;
      show('service_error', 'Could not start sign-in. Check your connection and try again.');
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!client || signInButton.disabled) return;
    signInButton.disabled = true;
    signInButton.textContent = 'Signing in…';
    show('signed_out');
    try {
      const result = await client.auth.signInWithPassword({
        email: byId('email').value.trim(),
        password: password.value
      });
      password.value = '';
      if (result.error || !result.data.session) {
        if (result.error?.code === 'invalid_api_key' ||
            (result.error?.status === 401 && result.error?.code !== 'invalid_credentials')) {
          client = undefined;
          show('service_error', 'Reload the page to try again.');
        } else {
          show('signed_out', result.error?.code === 'invalid_credentials'
            ? 'Email or password is incorrect.'
            : 'Sign-in could not be completed. Try again.');
          password.focus();
        }
        return;
      }
      await checkAccess();
    } catch {
      show('signed_out', 'Sign-in could not be completed. Try again.');
    } finally {
      password.value = '';
      signInButton.textContent = 'Sign in';
      signInButton.disabled = false;
    }
  });

  retry.addEventListener('click', checkAccess);
  const leaveAccount = async () => {
    signOut.disabled = memberSignOut.disabled = true;
    try {
      const { error: failure } = await client.auth.signOut({ scope: 'local' });
      if (failure) throw failure;
      show('signed_out');
      byId('email').focus();
    } catch {
      const message = 'FORM could not sign you out. Try again or close this tab.';
      const status = byId('checklist-status');
      if (status && !checklist.hidden) {
        status.textContent = message;
        status.hidden = false;
      } else setError(message);
    } finally {
      signOut.disabled = memberSignOut.disabled = false;
    }
  };
  signOut.addEventListener('click', leaveAccount);
  memberSignOut.addEventListener('click', leaveAccount);

  void start();
})();
