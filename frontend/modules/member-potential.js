const potentialPage = document.querySelector('#potensi');
const potentialSearch = document.querySelector('#potential-search');
const potentialCategory = document.querySelector('#potential-category');
const potentialDistrict = document.querySelector('#potential-district');
const potentialList = document.querySelector('#potential-list');
const potentialStatus = document.querySelector('#potential-status');
const potentialRetry = document.querySelector('#potential-retry');
const potentialTemplate = document.querySelector('#potential-card-template');
let potentialActivities = [];
let potentialRequestVersion = 0;

function setPotentialFilter(select, label, key) {
  const selected = select.value;
  const options = [...new Set(potentialActivities.map(activity => activity[key]).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, 'id'));
  select.replaceChildren(new Option(label, ''), ...options.map(value => new Option(value, value)));
  if (options.includes(selected)) select.value = selected;
}

function renderMemberPotential() {
  const query = potentialSearch.value.trim().toLocaleLowerCase('id');
  const matches = potentialActivities.filter(activity =>
    (!potentialCategory.value || activity.category === potentialCategory.value) &&
    (!potentialDistrict.value || activity.district === potentialDistrict.value) &&
    Object.values(activity).some(value => value.toLocaleLowerCase('id').includes(query)));

  potentialList.replaceChildren(...matches.map(activity => {
    const card = potentialTemplate.content.firstElementChild.cloneNode(true);
    const title = activity.occupation || activity.position || activity.organization || activity.category || 'Keahlian';
    card.querySelector('h2').textContent = title;
    card.querySelector('[data-potential="member"]').textContent = activity.name;
    card.querySelector('.potential-initials').textContent = activity.name.trim()
      .split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toLocaleUpperCase('id');
    card.querySelector('.potential-district').hidden = !activity.district;
    card.querySelector('[data-potential="district"]').textContent = activity.district;
    card.querySelector('[data-potential="work"]').textContent =
      [activity.position, activity.organization].filter(value => value && value !== title).join(' · ');
    card.querySelector('.potential-expertise').hidden = !activity.expertise;
    card.querySelector('[data-potential="expertise"]').textContent = activity.expertise;
    const category = card.querySelector('[data-potential="category"]');
    category.hidden = !activity.category || activity.category === title;
    category.textContent = activity.category;
    return card;
  }));
  potentialStatus.textContent = matches.length ? matches.length + ' aktivitas' :
    potentialActivities.length ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas yang dibagikan.';
}

async function loadMemberPotential() {
  if (potentialPage.hidden || memberFeaturesAvailable !== true || !browserSessionToken) return;
  const token = browserSessionToken;
  const version = ++potentialRequestVersion;
  potentialRetry.hidden = true;
  potentialStatus.textContent = 'Memuat potensi anggota…';
  try {
    const result = await requestApi('potential.list', { token });
    if (version !== potentialRequestVersion || token !== browserSessionToken || memberFeaturesAvailable !== true) return;
    if (result.error === 'PROFILE_REQUIRED') {
      setMemberFeatureAccess(false);
      return;
    }
    if (!result.ok || !Array.isArray(result.activities)) throw new Error('Potential unavailable');

    const fields = ['name', 'district', 'category', 'occupation', 'position', 'organization', 'expertise'];
    potentialActivities = result.activities.map(activity =>
      Object.fromEntries(fields.map(field => [field, String(activity[field] ?? '')])));
    setPotentialFilter(potentialCategory, 'Semua bidang', 'category');
    setPotentialFilter(potentialDistrict, 'Semua kecamatan', 'district');
    renderMemberPotential();
  } catch {
    if (version !== potentialRequestVersion || token !== browserSessionToken || memberFeaturesAvailable !== true) return;
    potentialStatus.textContent = 'Potensi anggota belum bisa dimuat.';
    potentialRetry.hidden = false;
  }
}

potentialRetry.addEventListener('click', loadMemberPotential);
potentialSearch.addEventListener('input', renderMemberPotential);
potentialCategory.addEventListener('change', renderMemberPotential);
potentialDistrict.addEventListener('change', renderMemberPotential);
window.addEventListener('hashchange', loadMemberPotential);
window.addEventListener('ikpm-session-change', () => {
  if (memberFeaturesAvailable === true) {
    loadMemberPotential();
    return;
  }
  potentialRequestVersion += 1;
  potentialActivities = [];
  potentialList.replaceChildren();
  potentialSearch.value = '';
  setPotentialFilter(potentialCategory, 'Semua bidang', 'category');
  setPotentialFilter(potentialDistrict, 'Semua kecamatan', 'district');
  potentialRetry.hidden = true;
  potentialStatus.textContent = '';
});
loadMemberPotential();
