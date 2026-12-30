(() => {
  'use strict';

  const projectUrl = 'https://bpzyecaavzdfxxceqwwh.supabase.co';
  const byId = id => document.getElementById(id);
  const form = byId('sign-in');
  const inviteForm = byId('invite-setup');
  const setupKey = 'form:member-setup';
  const forgotPassword = document.createElement('a');
  forgotPassword.className = 'text-link';
  forgotPassword.href = 'reset-password.html';
  forgotPassword.textContent = 'Forgot your password?';
  form.append(forgotPassword);
  let inviteToken;
  const retry = byId('retry');
  const signOut = byId('sign-out');
  const memberSignOut = byId('member-sign-out');
  const memberTabs = byId('member-tabs');
  const checklist = byId('member-checklist');
  const accountView = byId('my-account');
  const progressSections = new Set(['#progress', '#photos', '#records']);
  const accountSections = new Set(['#my-account', '#settings', '#profile', '#training-days', '#injury', '#security']);
  let memberSignedIn = false;
  let memberReady = false;
  let accountRequest;
  const error = byId('error');
  const password = byId('password');
  const signInButton = form.querySelector('button');
  const ownerMfa = byId('owner-mfa');
  const mfaForm = byId('verify-mfa');
  const enrollButton = byId('enroll-mfa');
  const mfaSetup = byId('mfa-setup');
  const device = byId('mfa-device');
  const code = byId('mfa-code');
  let pendingFactor;
  let client;
  let programRequest;
  let trainingDayDefaults = [];
  let waitingForProgram = false;
  let waitingProgramStart = null;
  let pollingProgram = false;
  let checklistToday;
  let checklistDay;
  const trainingDaysDialog = byId('training-days-dialog');
  const trainingDaysForm = byId('training-days-form');
  const trainingDaysStatus = byId('training-days-status');

  const personalSchedule = new URLSearchParams(location.search).get('schedule') === 'mine';
  let staffScheduleRole;
  let personalProgram;
  let personalProgramRequest;
  const myProgramDialog = byId('my-program-dialog');
  const myProgramForm = byId('my-program-form');

  const screens = {
    service_error: ['Sign in', 'The sign-in service is unavailable.'],
    signed_out: ['Sign in', 'Use the email and password you set for FORM.'],
    invite: ['Set up your account', 'Choose a password you can use to sign in to FORM.'],
    checking: ['Sign in', 'Checking your session…'],
    renewal_required: ['Renewal required', 'Contact FORM Athletic Club to activate or renew your membership.'],
    active: ['Your training checklist', 'Loading your workouts…'],
    waiting_program: ['Waiting for your program', 'The club owner will assign your program. You can choose your training days while you wait.'],
    scheduled_program: ['Program assigned', 'Your program is ready for its start date.'],
    owner_mfa_required: ['Two-step verification', 'Use an authenticator app to verify your owner login.'],
    unavailable: ['Access check unavailable', 'Check again to see your membership status.']
  };

  function show(state, message = '') {
    const [title, description] = screens[state];
    byId('title').textContent = title;
    byId('description').textContent = description;
    form.hidden = state !== 'signed_out';
    inviteForm.hidden = state !== 'invite';
    ownerMfa.hidden = state !== 'owner_mfa_required';
    if (ownerMfa.hidden) clearMfa();
    programRequest?.abort();
    waitingForProgram = state === 'waiting_program' || state === 'scheduled_program';
    memberSignedIn = waitingForProgram || state === 'active' || state === 'renewal_required';
    showMemberChecklist(false);
    byId('waiting-training-days').hidden = !waitingForProgram;
    retry.hidden = !['renewal_required', 'unavailable', 'active', 'waiting_program', 'scheduled_program'].includes(state) || !client;
    retry.classList.toggle('primary', !waitingForProgram);
    retry.classList.toggle('secondary', waitingForProgram);
    signOut.hidden = !client || waitingForProgram || ['service_error', 'signed_out', 'checking', 'invite'].includes(state);
    error.textContent = message;
    error.hidden = !message;
    document.querySelector('.card').setAttribute('aria-busy', String(state === 'checking'));
  }

  async function checkAccess() {
    staffScheduleRole = undefined;
    personalProgram = undefined;
    show('checking');
    try {
      const { data, error: failure } = await client.rpc('form_access_state');
      if (!failure) window.formSession.keepForRole(data);
      if (!failure && (data === 'owner' || data === 'coach')) {
        if (!personalSchedule) {
          location.replace(data === 'owner' ? 'owner.html' : 'coach.html');
          return;
        }
        staffScheduleRole = data;
        show('active');
        const schedule = await client.rpc('form_ensure_staff_schedule');
        if (schedule.error) throw schedule.error;
        await loadMemberProgram('active');
        return;
      }
      if (failure || !Object.hasOwn(screens, data) || ['service_error', 'checking'].includes(data)) {
        show('unavailable', 'FORM could not verify access. Try again or sign out.');
        return;
      }
      show(data);
      if (data === 'owner_mfa_required') await loadMfa();
      if (data === 'active' || data === 'renewal_required') await loadMemberProgram(data);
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
    memberReady = visible;
    if (!visible) checklist.replaceChildren();
    showMemberView();
  }

  function showMemberView() {
    const progressVisible = memberSignedIn && !staffScheduleRole && progressSections.has(location.hash);
    const accountVisible = progressVisible || (memberSignedIn && !staffScheduleRole && accountSections.has(location.hash));
    const dashboard = byId('staff-dashboard-link');
    // The owner has the same tabs here as on owner.html, where My training is under More.
    const isOwner = staffScheduleRole === 'owner';
    document.querySelectorAll('[data-owner-tab]').forEach(link => { link.hidden = !isOwner; });
    dashboard.hidden = staffScheduleRole !== 'coach';
    if (staffScheduleRole === 'coach') dashboard.href = 'coach.html';
    else dashboard.removeAttribute('href');
    const trainingLink = byId('member-training-link');
    const progressLink = byId('member-progress-link');
    const accountLink = byId('member-account-link');
    trainingLink.hidden = isOwner;
    trainingLink.querySelector('span').textContent = staffScheduleRole ? 'My training' : 'Today';
    progressLink.hidden = accountLink.hidden = Boolean(staffScheduleRole);
    const currentLink = progressVisible ? progressLink : accountVisible ? accountLink : trainingLink;
    for (const link of [trainingLink, progressLink, accountLink]) {
      if (link === currentLink) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const memberLayout = memberReady || accountVisible;
    byId('main').hidden = memberLayout;
    byId('brand-styles').media = memberLayout ? 'not all' : 'all';
    byId('checklist-styles').media = memberLayout ? 'all' : 'not all';
    memberTabs.hidden = !memberSignedIn;
    memberSignOut.hidden = !memberSignedIn || !staffScheduleRole;
    checklist.hidden = !memberReady || accountVisible;
    accountView.hidden = !accountVisible;
    byId('account-styles').media = accountVisible ? 'all' : 'not all';
    byId('account-photo-styles').media = accountVisible ? 'all' : 'not all';
    const viewTitle = progressVisible ? 'Progress' : accountVisible ? 'Account' : memberReady ? 'Training checklist' : byId('title').textContent;
    document.title = viewTitle + ' | FORM Athletic Club';
    document.querySelector('.skip-link').hash = accountVisible ? 'my-account' : memberReady ? 'member-checklist' : 'main';

    if (accountVisible && !accountRequest) {
      accountRequest = new AbortController();
      window.mountFormMemberAccount(accountView, window.formMemberAccount(client), accountRequest.signal);
    } else if (!accountVisible && accountRequest) {
      accountRequest.abort();
      accountRequest = undefined;
    }
    if (accountVisible) {
      accountView.dataset.view = progressVisible ? 'progress' : 'account';
      byId('account-title').textContent = progressVisible ? 'Progress' : 'Account';
    }
  }

  async function loadMemberProgram(access) {
    const request = new AbortController();
    const { signal } = request;
    programRequest = request;
    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (signal.aborted) return;
      const memberId = sessionData?.session?.user?.id;
      if (sessionError || !memberId) throw new Error('Session unavailable');

      const { data: programStatus, error: programError } = await client.rpc('form_my_program_status').abortSignal(signal);
      if (signal.aborted) return;
      if (programError) throw programError;
      const next = programStatus[0];
      if (!next || !next.is_current) {
        trainingDayDefaults = [];
        waitingProgramStart = next?.starts_on ?? null;
        show(next ? 'scheduled_program' : 'waiting_program');
        if (next) {
          const starts = new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date(next.starts_on + 'T12:00:00'));
          byId('description').textContent = 'Your program starts ' + starts + '.';
        }
        return;
      }
      if (access !== 'active') return;

      const now = new Date();
      const dayMs = 86400000;
      const earliest = assignmentDay(new Date(now.getTime() - dayMs), 'UTC');
      const latest = assignmentDay(new Date(now.getTime() + dayMs), 'UTC');
      const findCurrent = async () => {
        const { data, error: failure } = await client.from('program_assignments')
          .select(`id, program_id, starts_on, ends_before, training_time_zone, is_standard_fallback, days:training_days(iso_weekday),
            program:programs(title, notes, workouts:program_exercises(
              id, workout_number, position, workout_title, warmup, sets, reps_min, reps_max,
              notes, exercise:exercises!program_exercises_exercise_id_fkey(id, name, demo_reference),
              alternative:exercises!program_exercises_alternative_exercise_id_fkey(id, demo_reference)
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
      const assignment = await findCurrent();
      if (signal.aborted) return;
      if (!assignment?.program?.workouts.length) throw new Error('Program unavailable');
      const today = () => assignmentDay(new Date(), assignment.training_time_zone);
      checklistToday = today;
      checklistDay = today();
      trainingDayDefaults = assignment.days.map(day => day.iso_weekday);
      checklist.replaceChildren(byId('checklist-template').content.cloneNode(true));
      await window.mountFormWorkout({ root: checklist, client, assignment, memberId, today, signal });
      if (!signal.aborted) {
        byId('program-actions').hidden = !staffScheduleRole;
        if (staffScheduleRole === 'owner') {
          personalProgram = { memberId, currentDays: trainingDayDefaults, today };
          byId('change-program').hidden = false;
        }
        showMemberChecklist(true);
      }
    } catch {
      if (signal.aborted) return;
      checklist.replaceChildren();
      byId('description').textContent = 'Your workout could not be loaded.';
      setError('Try again to load your training checklist.');
    }
  }

  window.addEventListener('hashchange', () => {
    showMemberView();
    // Each tab opens at the top. Links to a section inside a tab go to that section.
    const section = byId(location.hash.slice(1));
    if (section && accountView.contains(section) && section !== accountView) section.scrollIntoView();
    else if (memberSignedIn) window.scrollTo(0, 0);
  });
  function openMyProgram() {
    if (!memberReady || !personalProgram || myProgramDialog.open) return;
    personalProgramRequest = new AbortController();
    myProgramDialog.showModal();
    void window.FormCoaching.programForm(myProgramForm, window.formProgramAssignments(client), {
      ...personalProgram,
      today: personalProgram.today(),
      signal: personalProgramRequest.signal,
      buttonLabel: 'Save my program',
      onSaved: checkAccess
    });
  }
  byId('close-my-program').addEventListener('click', () => myProgramDialog.close());
  myProgramDialog.addEventListener('close', () => {
    personalProgramRequest?.abort();
    myProgramForm.replaceChildren();
    byId('change-program')?.focus();
  });

  async function openTrainingDays() {
    trainingDaysStatus.textContent = 'Loading training days…';
    const inputs = [...trainingDaysForm.querySelectorAll('input')];
    const save = trainingDaysForm.querySelector('button[type=submit]');
    inputs.forEach(input => { input.checked = false; input.disabled = true; });
    save.disabled = true;
    trainingDaysDialog.showModal();
    try {
      const { data: session, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session?.session) throw new Error('Sign in again to choose training days.');
      const { data, error: failure } = await client.from('member_training_preferences')
        .select('weekdays').eq('member_id', session.session.user.id).maybeSingle();
      if (failure) throw failure;
      if (!trainingDaysDialog.open) return;
      const days = memberReady ? trainingDayDefaults : data?.weekdays || [];
      inputs.forEach(input => { input.checked = days.includes(Number(input.value)); input.disabled = false; });
      trainingDaysStatus.textContent = '';
      save.disabled = false;
    } catch (error) {
      trainingDaysStatus.textContent = error.message || 'Could not load training days.';
    }
  }

  byId('waiting-training-days').addEventListener('click', openTrainingDays);
  // The checklist is rebuilt on each load, so its buttons are handled here.
  checklist.addEventListener('click', event => {
    if (event.target.closest('[data-edit-training-days]')) void openTrainingDays();
    else if (event.target.closest('#change-program')) openMyProgram();
  });
  accountView.addEventListener('click', event => {
    if (event.target.closest('[data-edit-training-days]')) void openTrainingDays();
    else if (event.target.closest('[data-sign-out]')) void leaveAccount();
  });
  byId('cancel-training-days').addEventListener('click', () => trainingDaysDialog.close());
  trainingDaysForm.addEventListener('submit', async event => {
    event.preventDefault();
    const weekdays = new FormData(trainingDaysForm).getAll('weekday').map(Number);
    if (!weekdays.length) {
      trainingDaysStatus.textContent = 'Choose at least one training day.';
      return;
    }
    const save = trainingDaysForm.querySelector('button[type=submit]');
    save.disabled = true;
    try {
      const { error: failure } = await client.rpc('form_save_my_training_days', { weekdays });
      if (failure) throw failure;
      trainingDaysDialog.close();
      await checkAccess();
    } catch (error) {
      trainingDaysStatus.textContent = error.message || 'Could not save training days.';
      save.disabled = false;
    }
  });

  window.setInterval(async () => {
    if (!waitingForProgram || pollingProgram || document.hidden || trainingDaysDialog.open || !accountView.hidden) return;
    pollingProgram = true;
    try {
      const { data, error: failure } = await client.rpc('form_my_program_status');
      const next = data?.[0];
      if (!failure && waitingForProgram && !trainingDaysDialog.open &&
          (next?.is_current || (next?.starts_on ?? null) !== waitingProgramStart)) await checkAccess();
    } catch {
      // The waiting page is retained through a failed background check.
    } finally {
      pollingProgram = false;
    }
  }, 30000);

  // An app can stay open overnight. Coming back on a new day loads that day's workout.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !memberReady || document.querySelector('dialog[open]') || !accountView.hidden) return;
    if (checklistToday() !== checklistDay) void checkAccess();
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

  async function start() {
    // Email links belong to the password page, even if Supabase sends them here.
    const linked = new URLSearchParams(location.hash.slice(1));
    if (linked.has('token_hash') || linked.has('error_code') || (linked.has('access_token') && ['invite', 'recovery'].includes(linked.get('type')))) {
      location.replace('reset-password.html' + location.hash);
      return;
    }
    const key = window.formSupabasePublishableKey;
    if (!window.supabase?.createClient || !key) {
      show('service_error', 'Could not load the sign-in service. Check your connection and reload the page.');
      return;
    }
    try {
      client = window.supabase.createClient(projectUrl, key, {
        auth: {
          storage: window.formSession.storage,
          storageKey: 'form:auth',
          detectSessionInUrl: false
        }
      });
      inviteToken = new URLSearchParams(location.hash.slice(1)).get('invite');
      if (inviteToken) {
        history.replaceState(null, '', location.pathname + location.search);
        show('invite');
        return;
      }
      const { data, error: failure } = await client.auth.getSession();
      if (failure) {
        show('unavailable', 'FORM could not restore your session. Try again or sign out.');
      } else if (data.session?.user.id === sessionStorage.getItem(setupKey)) {
        show('invite');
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

  inviteForm.addEventListener('submit', async event => {
    event.preventDefault();
    const newPassword = byId('invite-password');
    const confirmPassword = byId('invite-confirm-password');
    const submit = inviteForm.querySelector('button');
    if (submit.disabled) return;
    if (newPassword.value !== confirmPassword.value) {
      setError('The passwords do not match.');
      confirmPassword.focus();
      return;
    }
    submit.disabled = true;
    setError('');
    try {
      if (inviteToken) {
        // Until the password is set, this sign-in belongs to this tab only.
        window.formSession.keepOnDevice(false);
        const { data, error: failure } = await client.auth.verifyOtp({ token_hash: inviteToken, type: 'invite' });
        if (failure || !data.session) {
          setError(failure?.code === 'otp_expired'
            ? 'This setup link expired. Ask the owner for a new link.'
            : 'The setup link could not be verified. Try again or ask the owner for a new link.');
          return;
        }
        sessionStorage.setItem(setupKey, data.session.user.id);
        inviteToken = undefined;
      }

      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError || !session || session.user.id !== sessionStorage.getItem(setupKey)) {
        setError('Open your setup link again to continue.');
        return;
      }
      const { error: failure } = await client.auth.updateUser({ password: newPassword.value });
      if (failure) {
        setError(failure.code === 'weak_password' ? 'Choose a stronger password.' : 'Could not set your password. Try again.');
        return;
      }
      sessionStorage.removeItem(setupKey);
      inviteForm.reset();
      await checkAccess();
    } catch {
      setError('Account setup could not finish. Try again.');
    } finally {
      submit.disabled = false;
    }
  });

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
      history.replaceState(null, '', location.pathname + location.search);
      show('signed_out');
      byId('email').focus();
    } catch {
      const message = 'FORM could not sign you out. Try again or close this tab.';
      const status = byId('checklist-status');
      if (!accountView.hidden) window.FormUI.toast(message, 'bad');
      else if (status && !checklist.hidden) {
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
