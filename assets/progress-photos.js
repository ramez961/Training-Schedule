(() => {
  'use strict';

  const views = { front: 'Front', back: 'Back', left_side: 'Left side', right_side: 'Right side' };
  const dateLabel = value => new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value + 'T12:00:00'));
  const maxOriginalBytes = 30 * 1024 * 1024;

  function node(tag, text, attrs = {}) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    element.textContent = text;
    return element;
  }

  async function makeJpeg(file) {
    if (file.size > maxOriginalBytes) throw new Error('Choose a photo smaller than 30 MB.');
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('This photo could not be opened. Choose a JPEG, PNG, or WebP image.');
    }
    try {
      const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!blob) throw new Error('The photo could not be prepared for upload.');
      return blob;
    } finally {
      bitmap.close();
    }
  }

  function mount(root, backend, { signal, captureDate }) {
    const status = node('p', '', { class: 'photo-status', role: 'status' });
    const list = node('ul', '', { class: 'photo-list' });
    const preview = node('figure', '', { class: 'photo-preview', hidden: '' });
    const image = node('img', '', { alt: '' });
    const caption = node('figcaption', '');
    const closePreview = node('button', 'Close photo', { type: 'button', class: 'photo-button' });
    preview.append(image, caption, closePreview);
    let objectUrl;
    let viewRequest = 0;
    let busy = false;
    let listRequest = 0;

    function closeImage() {
      viewRequest++;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
      image.removeAttribute('src');
      preview.hidden = true;
    }
    closePreview.addEventListener('click', closeImage);
    signal.addEventListener('abort', closeImage, { once: true });

    async function showImage(photo, label) {
      closeImage();
      const request = viewRequest;
      status.textContent = 'Loading photo…';
      try {
        const blob = await backend.download(photo.object_path, signal);
        if (signal.aborted || request !== viewRequest) return;
        objectUrl = URL.createObjectURL(blob);
        image.src = objectUrl;
        image.alt = label + ' progress photo';
        caption.textContent = label;
        preview.hidden = false;
        status.textContent = '';
      } catch {
        if (!signal.aborted && request === viewRequest) status.textContent = 'Could not open this photo.';
      }
    }

    async function refresh() {
      const request = ++listRequest;
      try {
        const photos = await backend.list();
        if (signal.aborted || request !== listRequest) return false;
        list.replaceChildren(...photos.map(photo => {
          const label = `${views[photo.view] || 'Photo'} · ${dateLabel(photo.captured_on)}`;
          const row = node('li', '');
          const open = node('button', label, { type: 'button', class: 'photo-button' });
          open.addEventListener('click', () => void showImage(photo, label));
          row.append(open);
          if (captureDate) {
            const remove = node('button', 'Remove', { type: 'button', class: 'photo-button', 'aria-label': 'Remove ' + label });
            remove.addEventListener('click', async () => {
              if (busy || !window.confirm('Remove this progress photo? It will no longer be visible in the gallery.')) return;
              busy = remove.disabled = true;
              try {
                const result = await backend.remove(photo.id);
                if (signal.aborted) return;
                closeImage();
                if (await refresh()) status.textContent = result.removed ?
                  'Progress photo removed.' : 'The photo was hidden. Storage could not confirm file removal.';
              } catch {
                if (!signal.aborted) status.textContent = 'Could not remove this photo. Try again.';
              } finally {
                busy = remove.disabled = false;
              }
            });
            row.append(remove);
          }
          return row;
        }));
        if (!photos.length) list.append(node('li', 'No progress photos yet.'));
        return true;
      } catch {
        if (!signal.aborted && request === listRequest) {
          const retry = node('button', 'Try again', { type: 'button', class: 'photo-button' });
          retry.addEventListener('click', () => {
            status.textContent = 'Loading photos…';
            void refresh().then(loaded => { if (loaded) status.textContent = ''; });
          });
          const row = node('li', '');
          row.append(retry);
          list.replaceChildren(row);
          status.textContent = 'Could not load progress photos.';
        }
        return false;
      }
    }

    if (captureDate) {
      const uploadForm = node('form', '', { class: 'photo-form' });
      const angle = node('select', '', { id: 'progress-photo-view', name: 'view' });
      for (const [value, label] of Object.entries(views)) angle.append(node('option', label, { value }));
      const file = node('input', '', {
        id: 'progress-photo-file', type: 'file', accept: 'image/*', capture: 'user', required: ''
      });
      const upload = node('button', 'Save and share photo', { type: 'submit', class: 'primary' });
      uploadForm.append(
        node('p', 'Take a photo or choose an image. Saving shares it with the club owner and trainers who have photo access for your account.'),
        node('label', 'Photo angle', { for: angle.id }), angle,
        node('label', 'Progress photo', { for: file.id }), file, upload
      );
      uploadForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !file.files[0]) return;
        busy = upload.disabled = true;
        status.textContent = 'Preparing photo…';
        try {
          const jpeg = await makeJpeg(file.files[0]);
          if (signal.aborted) return;
          status.textContent = 'Uploading photo…';
          await backend.upload(jpeg, angle.value, captureDate());
          if (signal.aborted) return;
          uploadForm.reset();
          if (await refresh()) status.textContent = 'Progress photo saved.';
        } catch (error) {
          if (!signal.aborted) status.textContent = 'Could not save the photo. ' + (error?.message || 'Try again.');
        } finally {
          busy = upload.disabled = false;
        }
      });
      root.append(uploadForm);
    }
    root.append(status, list, preview);
    status.textContent = 'Loading photos…';
    void refresh().then(loaded => { if (loaded) status.textContent = ''; });
  }

  function openMemberDialog(root, backend, sessionSignal, captureDate) {
    const dialog = node('dialog', '', { class: 'progress-photo-dialog', 'aria-labelledby': 'progress-photo-title' });
    const heading = node('h2', 'Progress photos', { id: 'progress-photo-title' });
    const close = node('button', 'Close', { type: 'button', class: 'reset' });
    const content = node('div', '', { class: 'progress-photo-gallery' });
    const lifecycle = new AbortController();
    dialog.append(heading, content, close);
    root.append(dialog);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      lifecycle.abort();
      dialog.remove();
    }, { once: true });
    sessionSignal.addEventListener('abort', () => {
      lifecycle.abort();
      dialog.close();
    }, { signal: lifecycle.signal });
    mount(content, backend, { signal: lifecycle.signal, captureDate });
    dialog.showModal();
  }

  window.FormProgressPhotos = { mount, openMemberDialog };
})();
