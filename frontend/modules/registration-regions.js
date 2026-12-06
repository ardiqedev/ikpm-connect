const registrationRegionPage = document.querySelector('#daftar');
const registrationRegionStatus = document.querySelector('#region-status');
const regionRegency = document.querySelector('#regency');
const regionDistrict = document.querySelector('#district');
const regionVillage = document.querySelector('#village');
const villageSuggestions = document.querySelector('#village-suggestions');
const defaultRegencyCode = '33.07';
let registrationRegions = [];
let regionLoad;

function setRegistrationRegionOptions(select, level, parentCode) {
  const placeholder = select.options[0].cloneNode(true);
  const options = registrationRegions
    .filter(row => row.level === level && row.parentCode === parentCode)
    .map(row => new Option(row.name, row.code));
  select.replaceChildren(placeholder, ...options);
}

function updateRegistrationVillages() {
  const options = registrationRegions
    .filter(row => row.level === 'VILLAGE' && row.parentCode === regionDistrict.value)
    .map(row => new Option(row.name, row.name));
  villageSuggestions.replaceChildren(...options);
  regionVillage.value = '';
  regionVillage.disabled = !regionDistrict.value;
}

function updateRegistrationDistricts() {
  setRegistrationRegionOptions(regionDistrict, 'DISTRICT', regionRegency.value);
  regionDistrict.disabled = !regionRegency.value;
  updateRegistrationVillages();
}

function loadRegistrationRegions() {
  if (registrationRegionPage.hidden || !browserSessionReady || registrationRegions.length) return;
  regionLoad ??= fetchRegistrationRegions().finally(() => { regionLoad = undefined; });
  return regionLoad;
}

async function fetchRegistrationRegions() {
  registrationRegionStatus.textContent = 'Memuat referensi wilayah…';
  try {
    const result = await requestApi('registration.regions');
    if (!result.ok || !Array.isArray(result.regions)) {
      registrationRegionStatus.textContent = 'Referensi wilayah belum tersedia. Periksa versi Web App.';
      return;
    }
    if (!result.regions.some(row => row.level === 'REGENCY')) {
      registrationRegionStatus.textContent = 'Belum ada referensi wilayah resmi yang aktif di tab REGIONS.';
      return;
    }
    registrationRegions = result.regions;
    setRegistrationRegionOptions(regionRegency, 'REGENCY', '');
    const hasDefaultRegency = [...regionRegency.options].some(option => option.value === defaultRegencyCode);
    if (hasDefaultRegency) regionRegency.value = defaultRegencyCode;
    updateRegistrationDistricts();
    registrationRegionStatus.textContent = hasDefaultRegency
      ? 'Pilih kecamatan, lalu ketik nama desa/kelurahan.'
      : 'Pilih kabupaten/kota dan kecamatan, lalu ketik nama desa/kelurahan.';
  } catch {
    registrationRegionStatus.textContent = 'Wilayah gagal dimuat. Buka ulang Registrasi untuk mencoba lagi.';
  }
}

regionRegency.addEventListener('change', updateRegistrationDistricts);
regionDistrict.addEventListener('change', updateRegistrationVillages);
window.addEventListener('hashchange', loadRegistrationRegions);
loadRegistrationRegions();
