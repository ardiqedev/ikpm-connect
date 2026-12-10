const organizationPage = document.querySelector('#struktur');
const organizationPicker = document.querySelector('#organization-period-picker');
const organizationPeriod = document.querySelector('#organization-period');
const organizationStatus = document.querySelector('#organization-status');
const organizationRetry = document.querySelector('#organization-retry');
const organizationPanels = document.querySelector('#organization-groups');
const organizationAssignment = document.querySelector('#organization-assignment');
const organizationAssignmentForm = document.querySelector('#organization-assignment-form');
const organizationAssignmentFields = organizationAssignmentForm.querySelector('fieldset');
const organizationAssignmentStatus = document.querySelector('#organization-assignment-status');
const organizationAssignmentCurrent = document.querySelector('#organization-assignment-current');
const organizationUnlink = document.querySelector('#organization-unlink');
const organizationRemove = document.querySelector('#organization-remove');
const organizationAssignmentSubmit = organizationAssignmentForm.querySelector('[type="submit"]');
const organizationMyAssignment = document.querySelector('#organization-my-assignment');
const organizationNewAssignmentPeriod = document.querySelector('#organization-new-assignment-period');
const organizationNewAssignmentGroup = document.querySelector('#organization-new-assignment-group');
const organizationPositionLabels = { KETUA: 'Ketua', WAKIL: 'Wakil Ketua', PENGURUS: 'Pengurus' };
const organizationSections = [
  ['Pengurus inti', ['Penasihat', 'Ketua', 'Sekretaris', 'Bendahara']],
  ['Bidang', ['Bidang Dakwah', 'Bidang Pendidikan', 'Bidang Humas', 'Bidang Usaha Ekonomi',
    'Bidang Keputrian', 'Bidang Pengkaderan']]
];
organizationAssignmentForm.elements.group.replaceChildren(new Option('Pilih jabatan atau bidang', ''),
  ...organizationSections.flatMap(([, groups]) => groups.map(group => new Option(group, group))));
let organizationPeriods = [];
let organizationLoad = 0;
let organizationAccounts = null;
let organizationAccountLoad = 0;
let organizationAssignmentBusy = false;

function organizationPeriodLabel(period) {
  return period.replace('-', '–');
}

function renderOrganization(keepSelection = false) {
  const roster = organizationPeriods.find(item => item.period === organizationPeriod.value);
  organizationPanels.replaceChildren();
  organizationStatus.textContent = roster?.entries.length ? '' : 'Belum ada susunan formatur.';
  organizationAssignment.hidden = !browserSessionIsAdmin;
  renderOrganizationAssignment(roster, keepSelection);
  const own = roster?.myAssignment;
  organizationMyAssignment.hidden = !own;
  organizationMyAssignment.textContent = own ? 'Penugasan saya · ' +
    (own.position === 'PENGURUS' ? own.group : organizationPositionLabels[own.position]) +
    ' · ' + (own.active ? 'Aktif' : 'Nonaktif') : '';
  if (!roster) return;
  for (const [title, groups] of organizationSections) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    section.append(heading);
    for (const group of groups) {
      const entries = roster.entries.filter(entry => entry.group === group);
      if (!entries.length) continue;
      const panel = document.createElement('details');
      panel.className = 'panel organization-group';
      panel.open = group === 'Ketua';
      const summary = document.createElement('summary');
      const count = document.createElement('span');
      count.textContent = entries.length + ' orang';
      summary.append(group, count);
      const list = document.createElement('ol');
      for (const entry of entries) {
        const item = document.createElement('li');
        item.textContent = entry.displayName || entry.name;
        if (entry.alumniYear) {
          const year = document.createElement('small');
          year.textContent = 'Alumni ' + organizationPeriodLabel(entry.alumniYear);
          item.append(year);
        }
        list.append(item);
      }
      panel.append(summary, list);
      section.append(panel);
    }
    if (section.childElementCount > 1) organizationPanels.append(section);
  }
}

function showOrganizationPeriods(period, keepSelection = false) {
  organizationPeriods.sort((a, b) => b.period.localeCompare(a.period));
  organizationPeriod.replaceChildren(...organizationPeriods.map(item =>
    new Option(organizationPeriodLabel(item.period), item.period)));
  if (organizationPeriods.some(item => item.period === period)) organizationPeriod.value = period;
  organizationPicker.hidden = !organizationPeriods.length;
  renderOrganization(keepSelection);
}

async function loadOrganization() {
  if (organizationPage.hidden || memberFeaturesAvailable !== true || organizationAssignmentBusy) return;
  const request = ++organizationLoad;
  const token = browserSessionToken;
  organizationStatus.textContent = 'Memuat susunan formatur…';
  organizationRetry.hidden = true;
  try {
    const result = await requestApi('structure.list', { token });
    if (request !== organizationLoad || token !== browserSessionToken) return;
    if (!result.ok || !Array.isArray(result.periods)) throw new Error();
    organizationPeriods = result.periods;
    showOrganizationPeriods(organizationPeriod.value);
  } catch {
    if (request !== organizationLoad || token !== browserSessionToken) return;
    organizationStatus.textContent = 'Susunan formatur gagal dimuat.';
    organizationRetry.hidden = false;
  }
}

organizationPeriod.addEventListener('change', () => {
  organizationAssignmentStatus.textContent = '';
  renderOrganization();
});
organizationRetry.addEventListener('click', loadOrganization);
function renderOrganizationAssignment(roster, keepSelection = false) {
  const { entry } = organizationAssignmentForm.elements;
  const sameRoster = entry.dataset.period === roster?.period && entry.dataset.revision === roster?.revision;
  const previous = sameRoster || keepSelection ? entry.value : '';
  entry.dataset.period = roster?.period ?? '';
  entry.dataset.revision = roster?.revision ?? '';
  entry.replaceChildren(new Option('Pilih pengurus', ''), new Option('Tambah dari daftar anggota', 'new'),
    ...(roster?.entries ?? []).map((person, index) =>
      new Option([person.displayName || person.name, person.group, person.alumniYear].filter(Boolean).join(' · '), String(index))));
  entry.value = previous || (roster ? '' : 'new');
  renderOrganizationAssignmentFields();
}

function renderOrganizationPositions(group, saved) {
  const position = organizationAssignmentForm.elements.position;
  const options = group === 'Ketua' ? [new Option('Pilih peran', ''), new Option('Ketua', 'KETUA'),
    new Option('Wakil Ketua', 'WAKIL')] : [new Option('Pengurus', 'PENGURUS')];
  position.replaceChildren(...options);
  position.value = saved ?? options[0].value;
  position.disabled = !group;
}

function renderOrganizationAssignmentFields() {
  const { entry, account, active, group, assignmentPeriod } = organizationAssignmentForm.elements;
  const roster = organizationPeriods.find(item => item.period === organizationPeriod.value);
  const person = roster?.entries[entry.value];
  const adding = entry.value === 'new';
  organizationNewAssignmentGroup.hidden = organizationNewAssignmentPeriod.hidden = !adding;
  group.disabled = assignmentPeriod.disabled = !adding;
  group.required = assignmentPeriod.required = adding;
  if (adding && !assignmentPeriod.value) assignmentPeriod.value = roster?.period ?? '';
  const existing = person?.assignment;
  const candidates = organizationAccounts ?? [];
  const linkedAccount = candidates.find(item => item.accountId === existing?.accountId);
  account.replaceChildren(new Option('Pilih akun anggota', ''), ...candidates.map(item =>
    new Option(item.name + ' · ' + item.username, item.accountId)));
  if (existing && !linkedAccount) account.add(new Option('Akun tertaut tidak tersedia', existing.accountId));
  account.value = existing?.accountId ?? '';
  renderOrganizationPositions(adding ? group.value : person?.group, existing?.position);
  active.value = String(existing?.active ?? true);
  organizationAssignmentCurrent.textContent = !person ? '' : existing
    ? 'Tertaut · ' + (existing.active ? 'Aktif' : 'Nonaktif') : 'Belum tertaut ke akun.';
  organizationUnlink.hidden = adding;
  organizationUnlink.disabled = !existing;
  organizationRemove.hidden = !person;
  account.disabled = !organizationAccounts?.length || (!person && !adding);
  active.disabled = !person && !adding;
  organizationAssignmentSubmit.disabled = account.disabled;
  organizationAssignmentSubmit.textContent = adding ? 'Tambahkan pengurus' : 'Simpan penugasan';
  organizationAssignmentFields.disabled = organizationAssignmentBusy || organizationAssignment.hidden;
}

async function loadOrganizationAccounts() {
  if (!organizationAssignment.open || organizationAssignment.hidden || organizationAssignmentBusy) return;
  const token = browserSessionToken;
  const request = ++organizationAccountLoad;
  organizationAccounts = null;
  renderOrganizationAssignmentFields();
  organizationAssignmentStatus.textContent = 'Memuat akun anggota…';
  try {
    const result = await requestApi('structure.accounts', { token });
    if (request !== organizationAccountLoad || token !== browserSessionToken ||
        !browserSessionIsAdmin || !organizationAssignment.open) return;
    if (!result.ok) {
      const messages = {
        INVALID_REQUEST: 'Versi Web App ini belum mendukung daftar akun pengurus. Periksa deployment Apps Script yang dipakai.',
        FORBIDDEN: 'Daftar akun pengurus hanya dapat dibuka oleh admin.',
        AUTH_BUSY: 'Server sedang sibuk. Tutup lalu buka kembali menu ini.',
      };
      organizationAssignmentStatus.textContent = messages[result.error] ??
        'Akun gagal dimuat. Tutup lalu buka kembali menu ini.';
      return;
    }
    if (!Array.isArray(result.accounts)) throw new Error();
    organizationAccounts = result.accounts;
    renderOrganizationAssignmentFields();
    organizationAssignmentStatus.textContent = result.accounts.length ? '' : 'Belum ada akun anggota aktif dengan profil.';
  } catch {
    if (request === organizationAccountLoad && token === browserSessionToken && organizationAssignment.open) {
      organizationAssignmentStatus.textContent = 'Akun gagal dimuat. Tutup lalu buka kembali menu ini.';
    }
  }
}

async function saveOrganizationAssignment(unlink, remove = false) {
  if (!browserSessionIsAdmin || memberFeaturesAvailable !== true || organizationAssignmentBusy) return;
  const { entry, account, position, active, group, assignmentPeriod } = organizationAssignmentForm.elements;
  const roster = organizationPeriods.find(item => item.period === organizationPeriod.value);
  const adding = entry.value === 'new';
  if (adding && (unlink || remove)) return;
  const period = adding ? assignmentPeriod.value.trim().replace('–', '-') : roster?.period;
  if (adding && (!/^20\d{2}-20\d{2}$/.test(period) || period.slice(0, 4) > period.slice(5))) {
    organizationAssignmentStatus.textContent = 'Isi periode dengan tahun awal dan akhir, misalnya 2026-2030.';
    return;
  }
  if ((!adding && (!roster || entry.value === '')) || (!unlink && !remove && (account.disabled || !account.value || !position.value))) {
    organizationAssignmentStatus.textContent = 'Pilih pengurus, akun anggota, dan perannya.';
    return;
  }
  const token = browserSessionToken;
  const request = ++organizationLoad;
  organizationAssignmentBusy = true;
  organizationAssignmentFields.disabled = organizationPeriod.disabled = true;
  organizationAssignmentStatus.textContent = 'Menyimpan penugasan…';
  try {
    const target = organizationPeriods.find(item => item.period === period);
    const result = await requestApi(adding ? 'structure.addMember' : 'structure.assign', {
      token, period, revision: target?.revision ?? '', ...(adding ? { group: group.value } : { index: Number(entry.value) }),
      accountId: unlink || remove ? '' : account.value, position: position.value, active: active.value === 'true', remove,
    });
    if (request !== organizationLoad || token !== browserSessionToken) return;
    if (!result.ok) {
      const errors = {
        STRUCTURE_CHANGED: 'Susunan telah berubah. Buka ulang halaman, lalu coba lagi.',
        STRUCTURE_ACCOUNT_LINKED: 'Akun ini sudah tertaut pada pengurus lain di periode ini.',
        STRUCTURE_ACCOUNT_UNAVAILABLE: 'Akun ini sudah tidak tersedia untuk ditautkan.',
        STRUCTURE_ENTRY_EXISTS: 'Nama ini sudah ada di susunan. Pilih baris pengurus tersebut untuk menautkan akun.',
        STRUCTURE_FULL: 'Periode ini sudah berisi 100 pengurus.',
        INVALID_STRUCTURE: 'Periksa pilihan. Baris pengurus yang identik harus dibedakan sebelum ditautkan.',
      };
      organizationAssignmentStatus.textContent = errors[result.error] ?? 'Penugasan gagal disimpan.';
      return;
    }
    const samePeriod = roster?.period === period;
    organizationPeriods = organizationPeriods.filter(item => item.period !== period);
    organizationPeriods.push({ period, entries: result.entries, revision: result.revision, myAssignment: result.myAssignment });
    showOrganizationPeriods(period, samePeriod && !adding && !remove);
    if (adding) entry.value = String(result.entries.length - 1);
    organizationAssignmentStatus.textContent = remove ? 'Pengurus dihapus dari periode.' :
      adding ? 'Pengurus ditambahkan.' : unlink ? 'Tautan dilepas.' : 'Penugasan tersimpan.';
  } catch {
    if (token === browserSessionToken && request === organizationLoad) {
      organizationAssignmentStatus.textContent = 'Penugasan gagal disimpan. Coba lagi.';
    }
  } finally {
    organizationAssignmentBusy = false;
    organizationPeriod.disabled = false;
    renderOrganizationAssignmentFields();
    if (token !== browserSessionToken) loadOrganization();
  }
}

organizationAssignment.addEventListener('toggle', loadOrganizationAccounts);
organizationAssignmentForm.elements.entry.addEventListener('change', () => {
  if (organizationAccounts?.length) organizationAssignmentStatus.textContent = '';
  organizationAssignmentForm.elements.assignmentPeriod.value = organizationPeriod.value;
  renderOrganizationAssignmentFields();
});
organizationAssignmentForm.elements.group.addEventListener('change', event => renderOrganizationPositions(event.target.value));
organizationAssignmentForm.addEventListener('submit', event => {
  event.preventDefault();
  saveOrganizationAssignment(false);
});
organizationUnlink.addEventListener('click', () => saveOrganizationAssignment(true));
organizationRemove.addEventListener('click', () => {
  if (window.confirm('Hapus pengurus yang dipilih dari periode ini?')) saveOrganizationAssignment(false, true);
});

window.addEventListener('hashchange', loadOrganization);
window.addEventListener('ikpm-session-change', () => {
  ++organizationLoad;
  ++organizationAccountLoad;
  organizationPeriods = [];
  organizationPeriod.replaceChildren();
  organizationPicker.hidden = true;
  organizationAccounts = null;
  organizationAssignment.hidden = true;
  organizationAssignment.open = false;
  organizationAssignmentForm.reset();
  organizationAssignmentStatus.textContent = '';
  organizationMyAssignment.hidden = true;
  organizationMyAssignment.textContent = '';
  renderOrganizationAssignment();
  organizationRetry.hidden = true;
  organizationPanels.replaceChildren();
  organizationStatus.textContent = '';
  loadOrganization();
});
loadOrganization();
