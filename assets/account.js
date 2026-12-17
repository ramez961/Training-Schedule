(() => {
  'use strict';

  window.mountFormMemberAccount = (root, B, signal) => {
    const view = document.createElement('div');
    view.append(document.getElementById('account-template').content.cloneNode(true));
    root.replaceChildren(view);
    signal.addEventListener('abort', () => view.remove(), { once: true });
    const { h, localDay, formatNumber, formatDate, toast } = window.FormUI;
    const $ = id => view.querySelector('#' + id);
    let account;
    let notice;
    let loading = false;
    let photoSession;

    function showAge() {
      const birth = $('birth-date').value;
      if (!birth || birth > localDay()) {
        $('profile-age').textContent = '';
        return;
      }
      const [year, month, day] = birth.split('-').map(Number);
      const today = new Date();
      const birthdayPassed = today.getMonth() + 1 > month ||
        (today.getMonth() + 1 === month && today.getDate() >= day);
      $('profile-age').textContent = 'Age ' + (today.getFullYear() - year - (birthdayPassed ? 0 : 1));
    }

    function renderProfile() {
      for (const field of $('profile-form').elements) {
        if (field.name) {
          const value = account.profile[field.name] ?? '';
          if (field.name === 'sex' && value && ![...field.options].some(option => option.value === value)) {
            field.add(new Option(value, value));
          }
          field.value = value;
        }
      }
      $('birth-date').max = localDay();
      $('height').value = account.height?.height_cm ?? '';
      showAge();
      renderHeight();
    }

    function renderHeight() {
      $('account-height-value').textContent = account.height ?
        formatNumber(Number(account.height.height_cm)) + ' cm' : '—';
    }

    function mountProgressPhotos() {
      photoSession?.abort();
      photoSession = new AbortController();
      signal.addEventListener('abort', () => photoSession?.abort(), { once: true });
      const root = $('account-photos');
      root.replaceChildren();
      window.FormProgressPhotos.mount(root, B.photos(account.profile.id), {
        signal: photoSession.signal, captureDate: localDay,
        onList: photos => { $('account-photo-count').textContent = formatNumber(photos.length); }
      });
    }

    async function loadInjury() {
      const status = $('injury-status');
      try {
        const { latest, notice: current } = await B.getInjurySettings();
        notice = current;
        if (!notice) {
          status.textContent = latest?.current_injuries ? 'Saved note: ' + latest.current_injuries + '\nThe club has not enabled updates to injury information.' : 'The club has not enabled its injury information notice yet.';
          return;
        }
        $('injury-notice').textContent = notice.notice;
        $('current-injuries').value = latest?.current_injuries || '';
        if (latest) status.textContent = 'Last saved ' + formatDate(latest.created_at) + '.';
        $('injury-form').hidden = false;
      } catch {
        status.textContent = 'Injury information is currently unavailable.';
      }
    }

    async function loadRecords() {
      const root = $('personal-records');
      try {
        const records = await B.records().list(account.profile.id);
        $('account-record-count').textContent = formatNumber(records.length);
        root.replaceChildren(...(records.length ? [h('table', { class: 'mini-table' },
          h('thead', {}, h('tr', {}, ['Exercise', 'PR', 'Date', ''].map(label => h('th', { scope: 'col' }, label)))),
          h('tbody', {}, records.map(record => {
            const label = record.exercise?.name || 'Exercise';
            return h('tr', {}, h('td', {}, label),
              h('td', {}, formatNumber(record.load) + ' ' + record.load_unit),
              h('td', {}, formatDate(record.recorded_on + 'T12:00:00')),
              h('td', {}, h('button', {
                type: 'button', class: 'secondary small', 'aria-label': 'Remove PR for ' + label,
                onclick: async event => {
                  if (!confirm('Remove the personal record for ' + label + '?')) return;
                  event.target.disabled = true;
                  try {
                    await B.records().remove(record.exercise_id);
                    await loadRecords();
                  } catch {
                    toast('Could not remove this personal record. Try again.', 'bad');
                    event.target.disabled = false;
                  }
                }
              }, 'Remove')));
          }))
        )] : [h('p', { class: 'muted' }, 'No personal records saved yet.')]));
      } catch {
        root.textContent = 'Personal records could not load.';
      }
    }

    function bindForm(formId, statusId, action) {
      $(formId).addEventListener('submit', async event => {
        event.preventDefault();
        if (!account?.profile) return;
        const form = event.currentTarget;
        const button = form.querySelector('button[type=submit]');
        if (button.disabled) return;
        button.disabled = true;
        $(statusId).textContent = 'Saving…';
        try {
          $(statusId).textContent = await action(form);
        } catch (error) {
          $(statusId).textContent = error?.message || 'Could not save. Try again.';
        } finally {
          button.disabled = false;
        }
      });
    }

    bindForm('profile-form', 'profile-status', async form => {
      const fields = Object.fromEntries([...new FormData(form)].map(([field,value]) => [field, value.trim() || null]));
      account.profile = await B.saveProfile(account.profile.id, fields);
      showAge();
      return 'Profile saved.';
    });
    bindForm('height-form', 'height-status', async () => {
      const height = Number($('height').value);
      if (height !== Number(account.height?.height_cm)) {
        await B.saveHeight(account.profile.id, height, localDay());
        account.height = { height_cm: height };
      }
      renderHeight();
      return 'Height saved.';
    });
    bindForm('injury-form', 'injury-status', async () => {
      if (!notice || !$('injury-consent').checked) throw new Error('Read and acknowledge the current notice first.');
      await B.saveInjury(notice.version, $('current-injuries').value.trim());
      $('injury-consent').checked = false;
      return 'Injury information saved.';
    });
    bindForm('password-form', 'password-status', async form => {
      const password = $('new-password').value;
      if (password !== $('confirm-password').value) throw new Error('The passwords do not match.');
      try {
        await B.changePassword(password);
        return 'Password changed.';
      } finally {
        form.reset();
      }
    });

    async function load() {
      if (loading) return;
      loading = true;
      $('account-error').hidden = true;
      try {
        account = await B.getAccount();
        if (signal.aborted) return;
        if (!account || !['active', 'renewal_required'].includes(account.state)) throw new Error('Member session unavailable');
        $('account-email').textContent = account.email || '';
        $('account-renewal').hidden = account.state !== 'renewal_required';
        if (account.state !== 'active') return;
        renderProfile();
        $('username-hint').value = account.email || '';
        $('account-content').hidden = false;
        $('account-photo-shortcut').hidden = false;
        mountProgressPhotos();
        await Promise.all([loadInjury(), loadRecords()]);
      } catch {
        $('account-error').hidden = false;
      } finally {
        loading = false;
        $('account-loading').hidden = true;
      }
    }

    $('birth-date').addEventListener('input', showAge);
    $('account-retry').addEventListener('click', () => void load());
    void load();
  };
})();
