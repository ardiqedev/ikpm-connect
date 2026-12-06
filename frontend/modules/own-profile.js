const ownProfilePage = document.querySelector('#daftar');
const ownProfileStatus = document.querySelector('#profile-form-status');
const ownProfileHeading = document.querySelector('#profile-form-heading');
let loadedProfileToken = '';
let loadingProfileToken = '';

function resetOwnProfileForm() {
  registrationForm.hidden = true;
  registrationForm.reset();
  registrationForm.querySelector('.form-status').textContent = '';
  activityList.replaceChildren();
  resetRegistrationPhoto();
  registrationStep = 0;
  showRegistrationStep();
}

async function openOwnProfile() {
  if (!browserSessionReady) {
    if (loadedProfileToken || loadingProfileToken) resetOwnProfileForm();
    loadedProfileToken = loadingProfileToken = '';
    if (!ownProfilePage.hidden) {
      registrationForm.hidden = true;
      if (browserSessionChecking) ownProfileStatus.textContent = 'Memeriksa sesi…';
      else location.hash = '#profil';
    }
    return;
  }
  if (ownProfilePage.hidden) return;

  const token = browserSessionToken;
  if (loadedProfileToken === token || loadingProfileToken === token) return;
  loadingProfileToken = token;
  resetOwnProfileForm();
  ownProfileStatus.textContent = 'Memuat profil…';
  try {
    const [result] = await Promise.all([
      requestApi('profile.get', { token }),
      loadRegistrationRegions(),
    ]);
    if (token !== browserSessionToken || !browserSessionReady) return;
    if (result.error === 'SESSION_INVALID') {
      browserSessionToken = '';
      persistBrowserSession('');
      showBrowserSession('', 'Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    if (!result.ok) throw new Error('Profile unavailable');

    const profile = result.profile ?? {};
    document.querySelector('#show-directory-photo').checked = result.visibility?.photo === true;
    document.querySelector('#show-directory-profession').checked = result.visibility?.profession === true;
    for (const input of registrationForm.querySelectorAll('[data-profile]')) {
      if ([regionRegency, regionDistrict, regionVillage].includes(input)) continue;
      input.value = profile[input.dataset.profile] ?? '';
    }
    regionRegency.value = profile.regency_code ?? (
      [...regionRegency.options].some(option => option.value === defaultRegencyCode) ? defaultRegencyCode : ''
    );
    updateRegistrationDistricts();
    regionDistrict.value = profile.district_code ?? '';
    updateRegistrationVillages();
    regionVillage.value = profile.village_name ?? '';

    const activities = result.activities?.length ? result.activities : [{}];
    for (const savedActivity of activities) {
      const activity = appendRegistrationActivity();
      const category = activity.querySelector('[data-profession-category]');
      for (const input of activity.querySelectorAll('[data-activity]')) {
        input.value = savedActivity[input.dataset.activity] ?? '';
      }
      category.dispatchEvent(new Event('change'));
    }
    ownProfileHeading.textContent = result.profile ? 'Edit Profil' : 'Isi Profil';
    document.querySelector('#profile-edit-link a').textContent = result.profile ? 'Edit Profil' : 'Isi Profil';
    loadedProfileToken = token;
    ownProfileStatus.textContent = '';
    registrationForm.hidden = false;
    if (result.hasPhoto) {
      try {
        const photoResult = await requestApi('profile.photo.get', { token });
        if (token === browserSessionToken && photoResult.ok && !registrationPhoto.files[0] && !removeSavedPhoto) {
          showStoredProfilePhoto(photoResult.photo);
        }
      } catch {
        if (token === browserSessionToken) photoStatus.textContent = 'Foto yang tersimpan belum bisa dimuat.';
      }
    }
  } catch {
    if (token === browserSessionToken) {
      ownProfileStatus.textContent = 'Profil belum bisa dimuat. Kembali ke Profil Saya lalu coba lagi.';
    }
  } finally {
    if (loadingProfileToken === token) loadingProfileToken = '';
  }
}

window.addEventListener('hashchange', openOwnProfile);
window.addEventListener('ikpm-session-change', openOwnProfile);
openOwnProfile();
