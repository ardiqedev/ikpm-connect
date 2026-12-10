const homeProfilePage = document.querySelector('#beranda');
const homeAvatarPhoto = document.querySelector('#home-avatar-photo');
const homeAvatarIcon = document.querySelector('#home-avatar-icon');
let homePhotoToken = '';
let homePhotoRequest = 0;

function resetHomeAvatar() {
  ++homePhotoRequest;
  homePhotoToken = '';
  homeAvatarPhoto.hidden = true;
  homeAvatarPhoto.removeAttribute('src');
  homeAvatarIcon.removeAttribute('hidden');
}

async function loadHomeAvatar() {
  const token = browserSessionToken;
  if (homeProfilePage.hidden || memberFeaturesAvailable !== true || !token || token === homePhotoToken) return;
  homePhotoToken = token;
  const request = ++homePhotoRequest;
  try {
    const result = await requestApi('profile.photo.get', { token });
    if (request !== homePhotoRequest || token !== browserSessionToken) return;
    if (!result.ok) {
      homePhotoToken = '';
      return;
    }
    if (typeof result.photo === 'string' && /^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(result.photo)) {
      homeAvatarPhoto.src = 'data:image/jpeg;base64,' + result.photo;
    }
  } catch {
    if (request === homePhotoRequest && token === browserSessionToken) homePhotoToken = '';
  }
}

homeAvatarPhoto.addEventListener('load', () => {
  if (!homeAvatarPhoto.hasAttribute('src') || homePhotoToken !== browserSessionToken) return;
  homeAvatarPhoto.hidden = false;
  homeAvatarIcon.setAttribute('hidden', '');
});
homeAvatarPhoto.addEventListener('error', () => {
  homeAvatarPhoto.hidden = true;
  homeAvatarIcon.removeAttribute('hidden');
});

window.addEventListener('hashchange', loadHomeAvatar);
for (const event of ['ikpm-session-change', 'ikpm-profile-photo-change']) {
  window.addEventListener(event, () => {
    resetHomeAvatar();
    loadHomeAvatar();
  });
}
loadHomeAvatar();
