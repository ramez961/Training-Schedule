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

  function mount(root, backend, { signal, captureDate, onList }) {
    const status = node('p', '', { class: 'photo-status', role: 'status' });
    const list = node('ul', '', { class: 'photo-list', role: 'list' });
    const preview = node('figure', '', { class: 'photo-preview', hidden: '' });
    const image = node('img', '', { alt: '' });
    const caption = node('figcaption', '');
    const closePreview = node('button', 'Close photo', { type: 'button', class: 'photo-button' });
    preview.append(image, caption, closePreview);
    let objectUrl;
    let openPhotoButton;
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
    closePreview.addEventListener('click', () => {
      closeImage();
      openPhotoButton?.focus();
    });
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
        closePreview.focus();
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
          const angle = views[photo.view] || 'Photo';
          const date = dateLabel(photo.captured_on);
          const label = angle + ' · ' + date;
          const row = node('li', '');
          const info = node('div', '', { class: 'photo-entry-label' });
          info.append(node('time', date, { datetime: photo.captured_on }), node('span', angle));
          const open = node('button', 'View photo', { type: 'button', class: 'photo-button', 'aria-label': 'View ' + label });
          open.addEventListener('click', () => {
            openPhotoButton = open;
            void showImage(photo, label);
          });
          row.append(info, open);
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
        onList?.(photos);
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
      const add = node('button', 'Add photo', {
        type: 'button', class: 'primary photo-add', 'aria-expanded': 'false', 'aria-controls': 'photo-upload'
      });
      const uploadForm = node('form', '', { class: 'photo-form', id: 'photo-upload', hidden: '' });
      const angle = node('select', '', { id: 'progress-photo-view', name: 'view' });
      for (const [value, label] of Object.entries(views)) angle.append(node('option', label, { value }));
      const file = node('input', '', { id: 'progress-photo-file', type: 'file', accept: 'image/*' });
      const camera = node('input', '', { id: 'progress-photo-camera', type: 'file', accept: 'image/*', capture: 'user' });
      const draft = node('figure', '', { class: 'photo-preview', hidden: '' });
      const draftImage = node('img', '', { alt: 'Preview of the photo you selected' });
      draft.append(draftImage);
      const upload = node('button', 'Save and share photo', { type: 'submit', class: 'primary', disabled: '' });
      const cancel = node('button', 'Cancel', { type: 'button', class: 'secondary' });
      const actions = node('div', '', { class: 'actions' });
      actions.append(upload, cancel);
      uploadForm.append(
        node('p', 'Saving shares the photo with the club owner.'),
        node('label', 'Photo angle', { for: angle.id }), angle,
        node('label', 'Take a photo', { for: camera.id }), camera,
        node('label', 'Choose an existing photo', { for: file.id }), file, draft, actions
      );
      let draftUrl;
      let preparedPhoto;
      let selection = 0;

      function clearDraft() {
        selection++;
        if (draftUrl) URL.revokeObjectURL(draftUrl);
        draftUrl = undefined;
        preparedPhoto = undefined;
        draft.hidden = upload.disabled = true;
        draftImage.removeAttribute('src');
      }

      function closeUpload() {
        clearDraft();
        uploadForm.reset();
        uploadForm.hidden = true;
        add.hidden = false;
        add.setAttribute('aria-expanded', 'false');
        add.focus();
      }

      async function preparePhoto(input, otherInput) {
        clearDraft();
        otherInput.value = '';
        const selected = input.files[0];
        if (!selected) {
          status.textContent = '';
          return;
        }
        const request = selection;
        status.textContent = 'Preparing photo preview…';
        try {
          const jpeg = await makeJpeg(selected);
          if (signal.aborted || request !== selection) return;
          draftUrl = URL.createObjectURL(jpeg);
          draftImage.src = draftUrl;
          preparedPhoto = jpeg;
          draft.hidden = upload.disabled = false;
          status.textContent = '';
        } catch (error) {
          if (!signal.aborted && request === selection) status.textContent = error.message;
        }
      }

      add.addEventListener('click', () => {
        uploadForm.hidden = false;
        add.hidden = true;
        add.setAttribute('aria-expanded', 'true');
        angle.focus();
      });
      cancel.addEventListener('click', () => {
        closeUpload();
        status.textContent = '';
      });
      file.addEventListener('change', () => void preparePhoto(file, camera));
      camera.addEventListener('change', () => void preparePhoto(camera, file));
      signal.addEventListener('abort', clearDraft, { once: true });
      uploadForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !preparedPhoto) return;
        busy = true;
        for (const field of [file, camera, angle, upload, cancel]) field.disabled = true;
        status.textContent = 'Uploading photo…';
        try {
          await backend.upload(preparedPhoto, angle.value, captureDate());
          if (signal.aborted) return;
          closeUpload();
          if (await refresh()) status.textContent = 'Progress photo saved.';
        } catch (error) {
          if (!signal.aborted) status.textContent = 'Could not save the photo. ' + (error?.message || 'Try again.');
        } finally {
          busy = false;
          for (const field of [file, camera, angle, cancel]) field.disabled = false;
          upload.disabled = !preparedPhoto;
        }
      });
      root.append(add, uploadForm);
    }
    root.append(status, list, preview);
    status.textContent = 'Loading photos…';
    void refresh().then(loaded => { if (loaded) status.textContent = ''; });
  }

  window.FormProgressPhotos = { mount };
})();
