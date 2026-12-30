// Password reset: request an emailed link, then choose a new password from that link.
(() => {
  'use strict';

  const projectUrl = 'https://bpzyecaavzdfxxceqwwh.supabase.co';
  const byId = id => document.getElementById(id);
  const requestForm = byId('request-form');
  const updateForm = byId('update-form');
  const mfaField = byId('mfa-field');
  const code = byId('mfa-code');
  const expiredLink = 'That link expired or was already used. Enter your email to get a new one.';
  let client;
  let factors = [];
  // From a FORM email or a link the owner shared. It is used only when the form is submitted,
  // so mail scanners that open links can't use it up.
  let link;

  function setError(message = '') {
    byId('error').textContent = message;
    byId('error').hidden = !message;
  }

  function show(form, title, description) {
    requestForm.hidden = form !== requestForm;
    updateForm.hidden = form !== updateForm;
    byId('title').textContent = title;
    byId('description').textContent = description;
  }

  async function check(request) {
    const { data, error } = await request;
    if (error) throw error;
    return data;
  }

  async function start() {
    const key = window.formSupabasePublishableKey;
    if (!window.supabase?.createClient || !key) {
      show(null, 'Reset your password', 'Could not load the reset service. Check your connection and reload the page.');
      return;
    }
    const hash = new URLSearchParams(location.hash.slice(1));
    const linkFailed = hash.has('error');
    const emailedType = hash.get('type');
    if (hash.get('token_hash') && ['invite', 'recovery'].includes(emailedType)) link = { token_hash: hash.get('token_hash'), type: emailedType };
    // Separate storage keeps the emailed link from replacing a sign-in open in this tab.
    client = window.supabase.createClient(projectUrl, key, {
      auth: { storage: sessionStorage, storageKey: 'form:reset', detectSessionInUrl: true }
    });
    if (link) {
      showUpdate(emailedType);
      return;
    }
    const { session } = await check(client.auth.getSession());
    if (!session) {
      show(requestForm, 'Reset your password', 'Enter the email you sign in with to get a reset link.');
      if (linkFailed) setError(expiredLink);
      return;
    }
    await loadFactors();
    showUpdate(emailedType);
  }

  function showUpdate(type) {
    show(updateForm, type === 'invite' ? 'Welcome to FORM' : 'Set a new password',
      (type === 'invite' ? 'Choose a password for your account. ' : '') + 'Use at least 8 characters.');
  }

  async function loadFactors() {
    const level = await check(client.auth.mfa.getAuthenticatorAssuranceLevel());
    if (level.nextLevel === 'aal2' && level.currentLevel !== 'aal2') {
      factors = (await check(client.auth.mfa.listFactors())).totp.filter(factor => factor.status === 'verified');
    }
    mfaField.hidden = !factors.length;
    code.required = factors.length > 0;
  }

  requestForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = requestForm.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    setError();
    try {
      await check(client.auth.resetPasswordForEmail(byId('email').value.trim(), {
        redirectTo: new URL('reset-password.html', location.href).href
      }));
      // The same message is used whether or not the email has an account.
      show(null, 'Check your email', 'If that email has a FORM account, a reset link is on its way. Check your spam folder too.');
    } catch (error) {
      setError(error?.status === 429 ? 'Too many requests. Wait a while, then try again.'
        : 'The reset link could not be sent. Try again or contact the club.');
    } finally {
      button.disabled = false;
    }
  });

  async function verifyCode() {
    for (const [index, factor] of factors.entries()) {
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.value });
      if (!error) {
        factors = [];
        mfaField.hidden = true;
        code.required = false;
        return true;
      }
      if (index === factors.length - 1) return false;
    }
    return true;
  }

  updateForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = updateForm.querySelector('button');
    if (button.disabled) return;
    const password = byId('new-password');
    const confirmation = byId('confirm-password');
    if (password.value !== confirmation.value) {
      setError('The passwords do not match.');
      confirmation.focus();
      return;
    }
    button.disabled = true;
    setError();
    try {
      if (link) {
        const { error } = await client.auth.verifyOtp(link);
        if (error) {
          // Only a rejected link is replaced. After a connection problem the same link can be tried again.
          if (!error.status || error.status >= 500 || error.status === 429) throw error;
          link = undefined;
          history.replaceState(null, '', location.pathname);
          show(requestForm, 'Get a new link', 'Enter the email you sign in with.');
          setError(expiredLink);
          return;
        }
        link = undefined;
        history.replaceState(null, '', location.pathname);
        await loadFactors();
        if (factors.length) {
          setError('Enter the code from your authenticator app to finish.');
          code.focus();
          return;
        }
      }
      if (!await verifyCode()) {
        setError('That code did not work. Enter the current code from your authenticator app.');
        code.value = '';
        code.focus();
        return;
      }
      await check(client.auth.updateUser({ password: password.value }));
      updateForm.reset();
      show(null, 'Password saved', 'You can now sign in with your new password.');
      byId('back').className = 'primary button-link';
      byId('back').textContent = 'Sign in';
      await client.auth.signOut({ scope: 'local' }).catch(() => {});
    } catch (error) {
      setError(error?.code === 'weak_password' ? 'Choose a stronger password.'
        : error?.code === 'same_password' ? 'Choose a password different from your current one.'
        : 'Could not save the password. Check your connection and try again.');
    } finally {
      button.disabled = false;
    }
  });

  byId('show-password').addEventListener('change', event => {
    for (const id of ['new-password', 'confirm-password']) byId(id).type = event.target.checked ? 'text' : 'password';
  });

  start().catch(() => show(null, 'Reset your password', 'Could not check your reset link. Reload the page to try again.'));
})();
