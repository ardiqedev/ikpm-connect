const memberPage = document.querySelector('#anggota');
const memberStatus = document.querySelector('#member-status');
const memberRetry = document.querySelector('#member-retry');
const memberList = document.querySelector('#member-list');
const memberSearch = document.querySelector('#member-search');
const memberDistrict = document.querySelector('#member-district');
const memberTemplate = document.querySelector('#member-card-template');
const memberClearFilter = document.querySelector('#member-clear-filter');
let directoryProfiles = null;
let memberLoadingToken = '';
let directoryPhotoObserver;
let directoryPhotoGeneration = 0;
const directoryPhotos = new Map();
const pendingDirectoryPhotos = new Set();

function resetDirectoryPhotos() {
  directoryPhotoObserver?.disconnect();
  directoryPhotoGeneration += 1;
  directoryPhotos.clear();
  pendingDirectoryPhotos.clear();
}

function showDirectoryPhoto(image) {
  const photo = directoryPhotos.get(image.dataset.photoKey);
  if (!photo) return;
  image.addEventListener('load', () => {
    image.hidden = false;
    image.previousElementSibling.hidden = true;
  }, { once: true });
  image.src = 'data:image/jpeg;base64,' + photo;
}

async function loadDirectoryPhotos(images) {
  const token = browserSessionToken;
  const generation = directoryPhotoGeneration;
  const keys = [...new Set(images.map(image => image.dataset.photoKey))]
    .filter(key => !directoryPhotos.has(key) && !pendingDirectoryPhotos.has(key));
  for (const key of keys) pendingDirectoryPhotos.add(key);

  for (let index = 0; index < keys.length; index += 6) {
    if (token !== browserSessionToken || generation !== directoryPhotoGeneration ||
        memberFeaturesAvailable !== true) return;
    const memberIds = keys.slice(index, index + 6);
    try {
      const response = await requestApi('members.photos', { token, memberIds });
      if (token !== browserSessionToken || generation !== directoryPhotoGeneration) return;
      if (!response.ok) continue;
      for (const id of memberIds) {
        const photo = response.photos?.[id];
        directoryPhotos.set(id, typeof photo === 'string' && photo.startsWith('/9j/') ? photo : '');
      }
      for (const image of memberList.querySelectorAll('img[data-photo-key]')) {
        if (memberIds.includes(image.dataset.photoKey)) showDirectoryPhoto(image);
      }
    } catch {
      // Initials remain visible if a photo cannot be loaded.
    } finally {
      if (generation === directoryPhotoGeneration) {
        for (const id of memberIds) pendingDirectoryPhotos.delete(id);
      }
    }
  }
}

function renderDirectory() {
  if (!directoryProfiles) return;
  const query = memberSearch.value.trim().toLocaleLowerCase('id');
  const hasFilter = Boolean(query || memberDistrict.value);
  const filtered = directoryProfiles.filter(profile =>
    (!memberDistrict.value || profile.district === memberDistrict.value) &&
    (profile.name.toLocaleLowerCase('id').includes(query) || profile.alumniYear.includes(query)));

  memberList.replaceChildren(...filtered.map(profile => {
    const card = memberTemplate.content.firstElementChild.cloneNode(true);
    card.querySelector('.member-initials').textContent = profile.name
      .split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toLocaleUpperCase('id');
    card.querySelector('[data-member="name"]').textContent = profile.name;
    card.querySelector('[data-member="summary"]').textContent =
      [profile.alumniYear && 'Alumni ' + profile.alumniYear, profile.district].filter(Boolean).join(' · ');
    if (profile.profession) {
      const profession = card.querySelector('[data-member="profession"]');
      profession.textContent = profile.profession;
      profession.hidden = false;
    }
    if (profile.photoKey) {
      const image = card.querySelector('img');
      image.dataset.photoKey = profile.photoKey;
      showDirectoryPhoto(image);
    }
    return card;
  }));

  memberClearFilter.hidden = !hasFilter;
  memberStatus.textContent = hasFilter
    ? filtered.length + ' dari ' + directoryProfiles.length + ' anggota' +
      (memberDistrict.value ? ' · ' + memberDistrict.value : '')
    : directoryProfiles.length ? directoryProfiles.length + ' anggota' : 'Belum ada anggota yang tersedia.';

  directoryPhotoObserver?.disconnect();
  const images = [...memberList.querySelectorAll('img[data-photo-key]')]
    .filter(image => !directoryPhotos.has(image.dataset.photoKey));
  if (!images.length) return;
  if (!('IntersectionObserver' in window)) {
    loadDirectoryPhotos(images);
    return;
  }
  const observer = new IntersectionObserver(entries => {
    const visibleAvatars = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
    for (const avatar of visibleAvatars) observer.unobserve(avatar);
    loadDirectoryPhotos(visibleAvatars.map(avatar => avatar.querySelector('img[data-photo-key]')));
  }, { rootMargin: '120px' });
  directoryPhotoObserver = observer;
  for (const image of images) observer.observe(image.parentElement);
}

async function loadMemberDirectory(refresh = false) {
  const token = browserSessionToken;
  if (memberPage.hidden || memberFeaturesAvailable !== true || !token || memberLoadingToken === token ||
      (directoryProfiles && !refresh)) return;

  memberRetry.hidden = true;
  if (!hasApiUrl()) {
    memberStatus.textContent = 'Data anggota belum tersedia. Periksa konfigurasi API.';
    return;
  }

  memberLoadingToken = token;
  memberStatus.textContent = 'Memuat data anggota…';
  directoryProfiles = null;
  resetDirectoryPhotos();
  memberList.replaceChildren();
  memberClearFilter.hidden = true;
  try {
    const { ok, members, error } = await requestApi('members.list', { token });
    if (token !== browserSessionToken || memberFeaturesAvailable !== true) return;
    if (error === 'PROFILE_REQUIRED' || error === 'SESSION_INVALID') {
      setMemberFeatureAccess(false);
      return;
    }
    if (!ok || !Array.isArray(members)) throw new Error('Directory unavailable');
    directoryProfiles = members.map(member => ({
      name: String(member.name ?? '').trim(),
      alumniYear: String(member.alumniYear ?? ''),
      district: String(member.district ?? '').trim(),
      profession: String(member.profession ?? '').trim(),
      photoKey: typeof member.photoKey === 'string' ? member.photoKey : '',
    })).filter(profile => profile.name);
    const districts = [...new Set(directoryProfiles.map(profile => profile.district).filter(Boolean))];
    const selectedDistrict = memberDistrict.value;
    memberDistrict.replaceChildren(new Option('Semua kecamatan', ''),
      ...districts.sort((left, right) => left.localeCompare(right, 'id')).map(district => new Option(district, district)));
    if (districts.includes(selectedDistrict)) memberDistrict.value = selectedDistrict;
    renderDirectory();
  } catch {
    if (token !== browserSessionToken || memberFeaturesAvailable !== true) return;
    memberStatus.textContent = 'Data anggota gagal dimuat.';
    memberRetry.hidden = false;
  } finally {
    if (memberLoadingToken === token) memberLoadingToken = '';
  }
}

memberRetry.addEventListener('click', () => loadMemberDirectory(true));
memberSearch.addEventListener('input', renderDirectory);
memberDistrict.addEventListener('change', renderDirectory);
memberClearFilter.addEventListener('click', () => {
  memberSearch.value = '';
  memberDistrict.value = '';
  renderDirectory();
  memberSearch.focus();
});
window.addEventListener('hashchange', () => loadMemberDirectory(true));
window.addEventListener('ikpm-session-change', () => {
  if (memberFeaturesAvailable !== true) {
    directoryProfiles = null;
    resetDirectoryPhotos();
    memberList.replaceChildren();
    memberDistrict.replaceChildren(new Option('Semua kecamatan', ''));
    memberSearch.value = '';
    memberRetry.hidden = true;
    memberClearFilter.hidden = true;
    memberStatus.textContent = '';
  } else {
    loadMemberDirectory();
  }
});
loadMemberDirectory();
