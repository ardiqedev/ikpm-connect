const registrationPhoto = document.querySelector('#registration-photo');
const photoPreview = document.querySelector('#photo-preview');
const photoImage = photoPreview.querySelector('img');
const photoStatus = document.querySelector('#photo-status');
const removePhoto = document.querySelector('#remove-registration-photo');
const photoLimit = 100_000;
let photoSelection = 0;
let photoPreviewUrl = '';
let savedPhoto = '';
let removeSavedPhoto = false;

function clearPhotoPreview() {
  photoPreview.hidden = true;
  photoImage.removeAttribute('src');
  if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
  photoPreviewUrl = '';
}

async function compressRegistrationPhoto(source) {
  const sourceUrl = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);

    for (const maxSide of [1024, 768, 576, 432, 320, 240]) {
      const scale = Math.min(1, maxSide / longestSide);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      for (const quality of [.86, .68, .5, .35]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob?.type === 'image/jpeg' && blob.size > 0 && blob.size < photoLimit) {
          return new File([blob], 'foto-profil.jpg', { type: 'image/jpeg' });
        }
      }
    }
    throw new Error('Photo could not be compressed below the limit.');
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

registrationPhoto.addEventListener('change', async () => {
  const selection = ++photoSelection;
  const source = registrationPhoto.files[0];
  clearPhotoPreview();
  registrationPhoto.setCustomValidity('');
  photoStatus.textContent = '';
  if (!source) return;
  removeSavedPhoto = false;

  registrationPhoto.setCustomValidity('Tunggu sampai foto selesai diproses.');
  photoStatus.textContent = 'Memperkecil foto…';

  try {
    const photo = await compressRegistrationPhoto(source);
    if (selection !== photoSelection) return;
    const files = new DataTransfer();
    files.items.add(photo);
    registrationPhoto.files = files.files;
    photoPreviewUrl = URL.createObjectURL(photo);
    photoImage.src = photoPreviewUrl;
    photoPreview.hidden = false;
    const size = Math.floor(photo.size / 100) / 10;
    photoStatus.textContent = 'Ukuran hasil: ' + size.toLocaleString('id-ID') + ' KB.';
  } catch {
    if (selection !== photoSelection) return;
    registrationPhoto.value = '';
    if (savedPhoto) showStoredProfilePhoto(savedPhoto);
    photoStatus.textContent = 'Foto gagal diproses. Coba pilih foto JPG atau PNG lain.';
  } finally {
    if (selection === photoSelection) registrationPhoto.setCustomValidity('');
  }
});

function resetRegistrationPhoto() {
  ++photoSelection;
  savedPhoto = '';
  removeSavedPhoto = false;
  registrationPhoto.value = '';
  registrationPhoto.setCustomValidity('');
  clearPhotoPreview();
  photoStatus.textContent = '';
}

function showStoredProfilePhoto(photo) {
  if (typeof photo !== 'string' || !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo)) return;
  clearPhotoPreview();
  savedPhoto = photo;
  photoImage.src = 'data:image/jpeg;base64,' + photo;
  photoPreview.hidden = false;
}

async function saveRegistrationPhoto(token) {
  const file = registrationPhoto.files[0];
  if (!file && !removeSavedPhoto) return true;
  try {
    let photo = null;
    if (file) {
      if (file.type !== 'image/jpeg' || file.size >= photoLimit) return false;
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(reader.result));
        reader.addEventListener('error', reject);
        reader.readAsDataURL(file);
      });
      photo = dataUrl.slice(dataUrl.indexOf(',') + 1);
    }
    if (token !== browserSessionToken) return false;
    const result = await requestApi(file ? 'profile.photo.save' : 'profile.photo.remove', { token, photo });
    if (!result.ok || token !== browserSessionToken) return false;
    window.dispatchEvent(new Event('ikpm-profile-photo-change'));

    if (file === registrationPhoto.files[0]) {
      registrationPhoto.value = '';
      removeSavedPhoto = false;
      if (photo) showStoredProfilePhoto(photo);
      else resetRegistrationPhoto();
    }
    return true;
  } catch {
    return false;
  }
}

removePhoto.addEventListener('click', () => {
  ++photoSelection;
  registrationPhoto.value = '';
  registrationPhoto.setCustomValidity('');
  clearPhotoPreview();
  removeSavedPhoto = Boolean(savedPhoto);
  photoStatus.textContent = removeSavedPhoto ? 'Foto akan dihapus saat profil disimpan.' : '';
  registrationPhoto.focus();
});
