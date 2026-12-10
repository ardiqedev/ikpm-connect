const adminMemberPage = document.querySelector('#kelola-anggota');
const adminMemberSearch = document.querySelector('#admin-member-search');
const adminMemberStatus = document.querySelector('#admin-member-status');
const adminMemberRetry = document.querySelector('#admin-member-retry');
const adminMemberList = document.querySelector('#admin-member-list');
const adminMemberDetailPage = document.querySelector('#detail-anggota-admin');
const adminMemberDetailHeading = document.querySelector('#admin-member-detail-heading');
const adminMemberTitle = document.querySelector('#admin-member-title');
const adminMemberSubtitle = document.querySelector('#admin-member-subtitle');
const adminMemberInitials = document.querySelector('#admin-member-initials');
const adminMemberPhoto = document.querySelector('#admin-member-photo');
const adminMemberDetail = document.querySelector('#admin-member-detail');
const adminMemberDetailStatus = document.querySelector('#admin-member-detail-status');
const adminMemberDetailRetry = document.querySelector('#admin-member-detail-retry');
const adminMemberIdentity = document.querySelector('#admin-member-identity');
const adminMemberContact = document.querySelector('#admin-member-contact');
const adminMemberActivities = document.querySelector('#admin-member-activities');
const adminMemberSocial = document.querySelector('#admin-member-social');
const adminMemberAccountFields = document.querySelector('#admin-member-account');
const adminMemberReset = document.querySelector('#admin-member-reset');
const adminMemberResetForm = document.querySelector('#admin-member-reset-form');
const adminMemberResetStatus = document.querySelector('#admin-member-reset-status');
const adminMemberTemporaryPassword = document.querySelector('#admin-member-temporary-password');
let adminMemberRecords = [];
let adminMemberSelection = null;
let adminMemberAccount = null;
let adminMemberGeneration = 0;
let adminMemberDetailGeneration = 0;
let adminMemberSaving = false;

function canManageMembers(page) {
  return browserSessionIsAdmin && memberFeaturesAvailable === true && !page.hidden;
}

function getAdminMemberInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
}

function adminMemberMetadata(year, district) {
  return [year ? 'Alumni ' + year : '', district].filter(Boolean).join(' · ');
}

function renderAdminMembers() {
  const query = adminMemberSearch.value.trim().toLowerCase();
  const results = adminMemberRecords.filter(record => [record.name, record.username, record.alumniYear]
    .some(value => value.toLowerCase().includes(query)));
  adminMemberStatus.textContent = results.length ? results.length + ' hasil' : 'Tidak ada anggota atau akun yang ditemukan.';
  adminMemberList.replaceChildren(...results.map(record => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'panel admin-member-card';
    const avatar = document.createElement('span');
    avatar.className = 'admin-member-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = getAdminMemberInitials(record.name || record.username);
    const identity = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = record.name || record.username;
    const metadata = document.createElement('small');
    metadata.textContent = adminMemberMetadata(record.alumniYear, record.district);
    metadata.hidden = !metadata.textContent;
    const note = document.createElement('small');
    note.textContent = [
      record.name && record.username ? '@' + record.username : '',
      !record.name ? 'Profil belum diisi' : '',
      !record.accountId ? 'Belum tertaut ke akun' : '',
    ].filter(Boolean).join(' · ');
    note.hidden = !note.textContent;
    identity.append(name, metadata, note);
    const label = document.createElement('span');
    label.textContent = 'Lihat detail ›';
    button.append(avatar, identity, label);
    button.addEventListener('click', () => {
      adminMemberSelection = record;
      location.hash = '#detail-anggota-admin';
    });
    item.append(button);
    return item;
  }));
}

async function loadAdminMembers() {
  if (!canManageMembers(adminMemberPage)) return;
  const token = browserSessionToken;
  const generation = ++adminMemberGeneration;
  adminMemberSearch.disabled = true;
  adminMemberList.replaceChildren();
  adminMemberRetry.hidden = true;
  adminMemberStatus.textContent = 'Memuat anggota…';
  try {
    const result = await requestApi('admin.members.list', { token });
    if (generation !== adminMemberGeneration || token !== browserSessionToken) return;
    if (!result.ok) {
      const messages = {
        INVALID_REQUEST: 'Endpoint belum mengenali Kelola Anggota. Perbarui deployment Apps Script ke versi yang memuat fitur ini.',
        SESSION_INVALID: 'Sesi sudah berakhir. Masuk kembali untuk membuka Kelola Anggota.',
        FORBIDDEN: 'Kelola Anggota hanya tersedia untuk akun admin.',
        PROFILE_REQUIRED: 'Lengkapi Profil Saya untuk membuka Kelola Anggota.',
        AUTH_BUSY: 'Server sedang sibuk. Coba lagi sebentar.',
      };
      adminMemberStatus.textContent = messages[result.error] || 'Daftar anggota belum bisa dimuat.';
      adminMemberRetry.hidden = false;
      return;
    }
    adminMemberRecords = result.records;
    adminMemberSearch.disabled = false;
    renderAdminMembers();
  } catch {
    if (generation !== adminMemberGeneration || token !== browserSessionToken) return;
    adminMemberStatus.textContent = 'Daftar anggota belum bisa dimuat.';
    adminMemberRetry.hidden = false;
  }
}

function clearAdminMemberDetail() {
  ++adminMemberDetailGeneration;
  adminMemberAccount = null;
  adminMemberReset.open = false;
  adminMemberReset.hidden = true;
  adminMemberResetForm.reset();
  adminMemberResetStatus.textContent = '';
  clearAdminTemporaryPassword();
  adminMemberDetail.hidden = true;
  adminMemberDetailRetry.hidden = true;
  for (const section of [adminMemberIdentity, adminMemberContact, adminMemberActivities, adminMemberSocial, adminMemberAccountFields]) {
    section.replaceChildren();
  }
  adminMemberDetailStatus.textContent = '';
  adminMemberTitle.textContent = '';
  adminMemberSubtitle.textContent = '';
  adminMemberInitials.textContent = '';
  adminMemberPhoto.hidden = true;
  adminMemberPhoto.removeAttribute('src');
}

function renderAdminMemberFields(list, fields) {
  for (const [label, value] of fields) {
    if (!value) continue;
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    list.append(row);
  }
  if (!list.childElementCount) {
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = 'Data';
    value.textContent = 'Belum diisi';
    list.append(label, value);
  }
}

function renderAdminMemberDetail({ profile, account, region, activities = [], visibility, photo }) {
  adminMemberAccount = account;
  adminMemberTitle.textContent = profile?.full_name || account?.username || adminMemberTitle.textContent;
  adminMemberInitials.textContent = getAdminMemberInitials(adminMemberTitle.textContent);
  adminMemberSubtitle.textContent = adminMemberMetadata(profile?.alumni_year, region?.district);
  if (typeof photo === 'string' && /^\/9j\/[a-z0-9+/]*={0,2}$/i.test(photo)) {
    adminMemberPhoto.src = 'data:image/jpeg;base64,' + photo;
    adminMemberPhoto.hidden = false;
  }
  renderAdminMemberFields(adminMemberIdentity, [
    ['ID anggota', profile?.member_id], ['Nama lengkap', profile?.full_name],
    ['Nama panggilan', profile?.nickname], ['Jenis kelamin', profile?.gender],
    ['Tempat lahir', profile?.birth_place], ['Tanggal lahir', profile?.birth_date],
    ['Tahun alumni', profile?.alumni_year], ['Sampai kelas', profile?.last_grade],
    ['Foto di direktori', visibility && (visibility.photo ? 'Ditampilkan' : 'Privat')],
  ]);
  renderAdminMemberFields(adminMemberContact, [
    ['Kabupaten/Kota', region?.regency || profile?.regency_code],
    ['Kecamatan', region?.district || profile?.district_code],
    ['Desa/Kelurahan', region?.village || profile?.village_name],
    ['Alamat', profile?.address], ['WhatsApp', profile?.whatsapp], ['Email', profile?.email],
    ['Google Maps', profile?.maps_url],
  ]);
  for (const activity of activities) {
    const list = document.createElement('dl');
    renderAdminMemberFields(list, [
      ['Bidang', activity.profession_category], ['Bidang lainnya', activity.profession_other],
      ['Profesi', activity.occupation], ['Jabatan', activity.position], ['Instansi atau usaha', activity.organization],
      ['Keahlian', activity.expertise], ['Deskripsi', activity.description],
    ]);
    adminMemberActivities.append(list);
  }
  if (!activities.length) {
    const message = document.createElement('p');
    message.textContent = 'Belum ada aktivitas.';
    adminMemberActivities.append(message);
  }
  if (visibility) {
    const sharing = document.createElement('dl');
    renderAdminMemberFields(sharing, [
      ['Profesi di direktori', visibility.profession ? 'Ditampilkan' : 'Privat'],
      ['Potensi anggota', visibility.potential ? 'Dibagikan' : 'Privat'],
    ]);
    adminMemberActivities.append(sharing);
  }
  renderAdminMemberFields(adminMemberSocial, [
    ['Facebook', profile?.facebook_url], ['Instagram', profile?.instagram_url], ['TikTok', profile?.tiktok_url],
    ['YouTube', profile?.youtube_url], ['LinkedIn', profile?.linkedin_url], ['Situs web', profile?.website_url],
  ]);
  renderAdminMemberFields(adminMemberAccountFields, account ? [
    ['Username', account.username], ['Role', account.role],
    ['Status akun', account.status === 'ACTIVE' ? 'Aktif' : account.status],
  ] : [['Status akun', 'Profil belum tertaut ke akun']]);
  adminMemberDetailStatus.textContent = !profile ? 'Profil belum diisi.' : '';
  adminMemberReset.hidden = !account?.canReset;
  adminMemberDetail.hidden = false;
}

async function showAdminMember() {
  if (!canManageMembers(adminMemberDetailPage)) return;
  const record = adminMemberSelection;
  if (!record) {
    location.replace('#kelola-anggota');
    return;
  }
  clearAdminMemberDetail();
  const generation = adminMemberDetailGeneration;
  const token = browserSessionToken;
  adminMemberTitle.textContent = record.name || record.username;
  adminMemberInitials.textContent = getAdminMemberInitials(adminMemberTitle.textContent);
  adminMemberSubtitle.textContent = adminMemberMetadata(record.alumniYear, record.district);
  adminMemberDetailStatus.textContent = 'Memuat detail…';
  try {
    const result = await requestApi('admin.members.detail', { token, accountId: record.accountId, memberId: record.memberId });
    if (generation !== adminMemberDetailGeneration || token !== browserSessionToken || !canManageMembers(adminMemberDetailPage)) return;
    if (!result.ok) throw new Error();
    renderAdminMemberDetail(result);
  } catch {
    if (generation !== adminMemberDetailGeneration || token !== browserSessionToken || !canManageMembers(adminMemberDetailPage)) return;
    adminMemberDetailStatus.textContent = 'Detail belum bisa dimuat.';
    adminMemberDetailRetry.hidden = false;
  }
}

function clearAdminTemporaryPassword() {
  adminMemberTemporaryPassword.textContent = '';
  adminMemberTemporaryPassword.hidden = true;
}

adminMemberReset.addEventListener('toggle', () => {
  if (!adminMemberReset.open) clearAdminTemporaryPassword();
});

adminMemberResetForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!canManageMembers(adminMemberDetailPage) || !adminMemberAccount?.canReset || adminMemberSaving) return;
  const token = browserSessionToken;
  const generation = adminMemberDetailGeneration;
  const submit = adminMemberResetForm.querySelector('button');
  adminMemberSaving = true;
  submit.disabled = true;
  clearAdminTemporaryPassword();
  adminMemberResetStatus.textContent = 'Membuat password sementara…';
  try {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const bytes = crypto.getRandomValues(new Uint8Array(20));
    const password = Array.from(bytes, byte => alphabet[byte & 63]).join('');
    const result = await requestApi('admin.members.resetTemporaryPassword',
      { token, accountId: adminMemberAccount.accountId, password });
    if (generation !== adminMemberDetailGeneration || token !== browserSessionToken || !canManageMembers(adminMemberDetailPage)) return;
    const messages = {
      INVALID_PASSWORD: 'Gunakan minimal 8 karakter dan maksimal 72 byte.',
      RESET_NOT_ALLOWED: 'Akun ini tidak dapat direset.',
      PASSWORD_UNCHANGED: 'Coba buat password sementara lagi.',
      AUTH_BUSY: 'Server sedang sibuk. Coba lagi sebentar.',
      INVALID_REQUEST: 'Perbarui deployment Apps Script sebelum melakukan reset.',
    };
    if (result.ok && adminMemberReset.open) {
      adminMemberTemporaryPassword.textContent = password;
      adminMemberTemporaryPassword.hidden = false;
      adminMemberResetStatus.textContent = 'Password sementara berlaku 24 jam. Salin sebelum menutup bagian ini.';
    } else {
      adminMemberResetStatus.textContent = result.ok ? 'Password sementara sudah dibuat. Buat lagi untuk memperoleh password yang dapat dibagikan.' :
        messages[result.error] || 'Reset belum berhasil.';
    }
  } catch {
    if (generation === adminMemberDetailGeneration && token === browserSessionToken && canManageMembers(adminMemberDetailPage)) {
      adminMemberResetStatus.textContent = 'Hasil reset belum terkonfirmasi. Periksa koneksi sebelum mencoba lagi.';
    }
  } finally {
    adminMemberSaving = false;
    submit.disabled = false;
  }
});

function syncAdminMembers() {
  ++adminMemberGeneration;
  clearAdminMemberDetail();
  if (canManageMembers(adminMemberDetailPage)) {
    window.scrollTo(0, 0);
    adminMemberDetailHeading.focus({ preventScroll: true });
    showAdminMember();
  } else {
    loadAdminMembers();
  }
}

function resetAdminMemberSession() {
  adminMemberRecords = [];
  adminMemberSelection = null;
  adminMemberSearch.value = '';
  adminMemberStatus.textContent = '';
  adminMemberRetry.hidden = true;
  adminMemberList.replaceChildren();
  syncAdminMembers();
}

adminMemberSearch.addEventListener('input', renderAdminMembers);
adminMemberRetry.addEventListener('click', loadAdminMembers);
adminMemberDetailRetry.addEventListener('click', showAdminMember);
adminMemberPhoto.addEventListener('error', () => { adminMemberPhoto.hidden = true; });
window.addEventListener('hashchange', syncAdminMembers);
window.addEventListener('ikpm-session-change', resetAdminMemberSession);
syncAdminMembers();
