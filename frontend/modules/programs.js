const programsPage = document.querySelector('#program-kerja');
const programsHome = document.querySelector('#beranda');
const homeProgramSection = document.querySelector('#home-program');
const homeProgramCard = document.querySelector('#home-program-card');
const homeProgramTitle = document.querySelector('#home-program-title');
const homeProgramStatus = document.querySelector('#home-program-status');
const homeProgramRetry = document.querySelector('#home-program-retry');
const programsEditor = document.querySelector('#program-editor');
const programsEditorTitle = document.querySelector('#program-editor-title');
const programsEditorInfo = document.querySelector('#program-editor-info');
const programForm = document.querySelector('#program-form');
const programFields = programForm.querySelector('fieldset');
const programSubmit = programForm.querySelector('[type="submit"]');
const programCancelEdit = document.querySelector('#program-cancel-edit');
const programsStatus = document.querySelector('#program-status');
const programsRetry = document.querySelector('#program-retry');
const programsList = document.querySelector('#program-list');
let programsRequest = 0;
let programsLoading = null;
let programsData = null;
let programAction = null;
let programDraftRequest = null;
let programEditing = null;
const programEditableFields = ['title', 'date', 'time', 'location', 'description', 'group', 'imageUrl'];

function programText(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function programIcon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(namespace, 'svg');
  const use = document.createElementNS(namespace, 'use');
  icon.setAttribute('class', 'icon');
  icon.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', './assets/icons/lucide.svg#' + name);
  icon.append(use);
  return icon;
}

function programCard(program, home = false) {
  const card = document.createElement('article');
  card.className = home ? 'panel program-card program-card-home' : 'panel program-card';
  if (/^https:\/\//i.test(program.imageUrl)) {
    const image = document.createElement('img');
    image.className = 'program-card-image';
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = program.imageUrl;
    card.append(image);
  }
  const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(program.date + 'T12:00:00Z'));
  const body = document.createElement('div');
  body.className = 'program-card-body';
  const header = document.createElement('div');
  header.className = 'program-card-heading';
  header.append(programText('h3', program.title));
  if (program.status === 'DRAFT') header.append(programText('span', 'Draf', 'program-card-status'));
  const metadata = document.createElement('ul');
  metadata.className = 'program-card-metadata';
  const time = programText('time', date + ' · ' + program.time + ' WIB');
  time.dateTime = program.date + 'T' + program.time + '+07:00';
  for (const [icon, content] of [
    ['calendar-days', time], ['map-pin', programText('span', program.location)],
    ['briefcase-business', programText('span', program.group)],
  ]) {
    const row = document.createElement('li');
    row.append(programIcon(icon), content);
    metadata.append(row);
  }
  body.append(header, metadata);
  if (!home) {
    body.append(programText('p', program.description, 'program-card-description'));
    const people = document.createElement('details');
    people.className = 'program-implementers';
    const list = document.createElement('ul');
    for (const person of program.implementers) {
      const position = person.position === 'WAKIL' ? 'Wakil Ketua' : person.group;
      list.append(programText('li', person.name + ' · ' + position));
    }
    const summary = document.createElement('summary');
    summary.append(programIcon('users'), programText('span', 'Pelaksana (' + program.implementers.length + ')'));
    people.append(summary, list);
    body.append(people);
    if (program.canViewMeetings === true) {
      const meeting = programText('button', 'Rapat program', 'button account-secondary');
      meeting.type = 'button';
      meeting.addEventListener('click', () => openProgramMeetings(program));
      body.append(meeting);
    }
    if (typeof program.revision === 'string') {
      const actions = document.createElement('div');
      actions.className = 'program-card-actions';
      const edit = programText('button', 'Edit', 'button account-secondary');
      edit.type = 'button';
      edit.disabled = Boolean(programAction);
      edit.addEventListener('click', () => startProgramEdit(program));
      actions.append(edit);
      if (program.status === 'DRAFT' && program.date >= programsData.today) {
        const publish = programText('button', 'Terbitkan', 'button');
        publish.type = 'button';
        publish.disabled = Boolean(programAction);
        publish.addEventListener('click', () => {
          if (window.confirm('Terbitkan “' + program.title + '” untuk seluruh anggota?')) {
            saveProgram('program.publish', { id: program.id });
          }
        });
        actions.append(publish);
      }
      body.append(actions);
    }
  }
  card.append(body);
  return card;
}

function updateProgramFormAvailability() {
  programFields.disabled = !programsData?.canManage || Boolean(programAction);
  const hasGroups = Boolean(programEditing || programsData?.groups.length);
  programForm.elements.group.disabled = !hasGroups;
  programSubmit.disabled = !hasGroups;
}

function renderProgramEditor() {
  const { canManage, today, groups, implementerCount } = programsData;
  programsEditor.hidden = !canManage;
  if (!canManage) {
    updateProgramFormAvailability();
    return;
  }
  const selected = programForm.elements.group.value;
  const options = [...groups];
  if (programEditing && !options.includes(programEditing.group)) options.push(programEditing.group);
  programForm.elements.group.replaceChildren(new Option('Pilih bidang', ''), ...options.map(group => new Option(group, group)));
  if (options.includes(selected)) programForm.elements.group.value = selected;
  programForm.elements.date.min = programEditing?.date < today ? programEditing.date : today;
  programsEditorTitle.textContent = programEditing ? 'Edit program kerja' : 'Buat program kerja';
  programSubmit.textContent = programEditing ? 'Simpan perubahan' : 'Simpan draf';
  programCancelEdit.hidden = !programEditing;
  programsEditorInfo.textContent = programEditing ? (programEditing.status === 'PUBLISHED' ?
    'Perubahan langsung terlihat oleh anggota setelah disimpan.' : 'Program tetap berstatus draf setelah disimpan.') :
    groups.length ? implementerCount + ' pengurus aktif otomatis dicatat sebagai pelaksana.' :
      'Tautkan dan aktifkan minimal satu pengurus pada bidang penanggung jawab di Struktur Organisasi.';
  updateProgramFormAvailability();
}

function startProgramEdit(program) {
  if (programAction || !programsData?.canManage) return;
  if (programForm.elements.title.value &&
      !window.confirm('Buka program ini dan ganti isian yang belum disimpan?')) return;
  programEditing = program;
  programDraftRequest = null;
  renderProgramEditor();
  for (const field of programEditableFields) programForm.elements[field].value = program[field];
  programsStatus.textContent = '';
  programsEditor.scrollIntoView({ block: 'start' });
  programForm.elements.title.focus({ preventScroll: true });
}

function renderPrograms() {
  const { programs, today } = programsData;
  const published = programs.filter(program => program.status === 'PUBLISHED');
  const upcoming = published.find(program => program.date >= today);
  const featured = upcoming ?? published[published.length - 1];
  homeProgramTitle.textContent = upcoming ? 'Program kerja terdekat' :
    featured ? 'Program kerja terakhir' : 'Program Kerja';
  homeProgramCard.replaceChildren(...(featured ? [programCard(featured, true)] : []));
  setHomeProgramStatus(featured ? '' : 'Belum ada program kerja yang diterbitkan.');
  renderProgramEditor();
  const ordered = [...programs].sort((a, b) => {
    const aPast = a.date < today;
    const bPast = b.date < today;
    return Number(aPast) - Number(bPast) || (aPast ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
  });
  programsList.replaceChildren(...ordered.map(program => programCard(program)));
}

function setHomeProgramStatus(message, retry = false) {
  homeProgramStatus.textContent = message;
  homeProgramStatus.hidden = !message;
  homeProgramRetry.hidden = !retry;
}

async function loadPrograms(message = '') {
  if ((!message && programsPage.hidden && programsHome.hidden) ||
      memberFeaturesAvailable !== true || !browserSessionToken || programAction || programsLoading !== null) return;
  const token = browserSessionToken;
  const request = ++programsRequest;
  programsLoading = request;
  homeProgramSection.hidden = false;
  setHomeProgramStatus(programsData ? '' : 'Memuat program kerja…');
  programsStatus.textContent = 'Memuat program kerja…';
  programsRetry.hidden = true;
  try {
    const result = await requestApi('program.list', { token });
    if (request !== programsRequest || token !== browserSessionToken) return;
    if (!result.ok || !Array.isArray(result.programs)) throw new Error();
    programsData = result;
    renderPrograms();
    programsStatus.textContent = message || (result.programs.length ? '' : 'Belum ada program kerja yang diterbitkan.');
  } catch {
    if (request !== programsRequest || token !== browserSessionToken) return;
    programsData = null;
    programsEditor.hidden = true;
    programFields.disabled = true;
    programsList.replaceChildren();
    homeProgramCard.replaceChildren();
    homeProgramTitle.textContent = 'Program Kerja';
    setHomeProgramStatus('Program kerja gagal dimuat.', true);
    programsStatus.textContent = 'Program kerja gagal dimuat. Coba muat ulang.';
    programsRetry.hidden = false;
  } finally {
    if (programsLoading === request) programsLoading = null;
  }
}

async function saveProgram(action, data) {
  if (programAction || programsPage.hidden || !programsData?.canManage || memberFeaturesAvailable !== true) return;
  const mutation = { token: browserSessionToken };
  if (!mutation.token) return;
  programAction = mutation;
  const request = ++programsRequest;
  programsLoading = null;
  programFields.disabled = true;
  for (const button of programsList.querySelectorAll('button')) button.disabled = true;
  programsStatus.textContent = action === 'program.publish' ? 'Menerbitkan program…' : 'Menyimpan program…';
  let message = '';
  try {
    const result = await requestApi(action, { token: mutation.token, ...data });
    if (mutation !== programAction || mutation.token !== browserSessionToken || request !== programsRequest) return;
    if (!result.ok) {
      const errors = {
        FORBIDDEN: 'Hanya Ketua dan Wakil Ketua aktif yang dapat mengelola program.',
        INVALID_PROGRAM: 'Periksa isian, tanggal pelaksanaan, dan bidang penanggung jawab.',
        PROGRAM_CLOSED: 'Tanggal pelaksanaan sudah lewat. Draf ini tidak dapat diterbitkan.',
        PROGRAM_CONFLICT: 'Isian draf berubah setelah percobaan sebelumnya. Muat ulang daftar sebelum mencoba lagi.',
        PROGRAM_CHANGED: 'Program sudah diubah. Salin isianmu, muat ulang daftar, lalu pilih Edit lagi.',
        PROGRAM_NOT_FOUND: 'Program tidak ditemukan pada periode aktif.',
      };
      if (action === 'program.create' && ['INVALID_PROGRAM', 'FORBIDDEN'].includes(result.error)) {
        programDraftRequest = null;
      }
      if (['PROGRAM_CONFLICT', 'PROGRAM_CHANGED'].includes(result.error)) programsRetry.hidden = false;
      programsStatus.textContent = errors[result.error] ?? 'Program gagal disimpan. Coba lagi.';
      return;
    }
    if (action !== 'program.publish') {
      programForm.reset();
      programDraftRequest = null;
      programEditing = null;
      renderProgramEditor();
    }
    message = action === 'program.create' ? 'Draf disimpan. Pilih Terbitkan pada kartu program untuk menayangkannya.' :
      action === 'program.update' ? 'Perubahan program disimpan.' : 'Program diterbitkan dan sudah dapat dilihat anggota.';
  } catch {
    if (mutation === programAction && mutation.token === browserSessionToken) {
      programsStatus.textContent = 'Hasil penyimpanan belum terkonfirmasi. Coba lagi dengan isian yang sama.';
    }
  } finally {
    if (programAction === mutation) {
      programAction = null;
      if (mutation.token === browserSessionToken && programsData) {
        updateProgramFormAvailability();
        for (const button of programsList.querySelectorAll('button')) button.disabled = false;
        if (message) await loadPrograms(message);
      }
    }
  }
}

programForm.addEventListener('submit', event => {
  event.preventDefault();
  if (programFields.disabled || programSubmit.disabled) return;
  const fields = Object.fromEntries(new FormData(programForm));
  if (programEditing) {
    saveProgram('program.update', { ...fields, id: programEditing.id, revision: programEditing.revision });
    return;
  }
  const signature = JSON.stringify(fields);
  if (programDraftRequest && programDraftRequest.signature !== signature) {
    programsStatus.textContent = 'Isian berubah. Muat ulang daftar untuk memeriksa draf sebelumnya.';
    programsRetry.hidden = false;
    return;
  }
  programDraftRequest ??= { signature, id: crypto.randomUUID() };
  saveProgram('program.create', { ...fields, id: programDraftRequest.id });
});

programCancelEdit.addEventListener('click', () => {
  programEditing = null;
  programForm.reset();
  renderProgramEditor();
  programsStatus.textContent = '';
});
programsRetry.addEventListener('click', () => {
  programDraftRequest = null;
  loadPrograms();
});
homeProgramRetry.addEventListener('click', () => loadPrograms());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !programsHome.hidden) loadPrograms();
});
window.addEventListener('pageshow', event => {
  if (event.persisted && !programsHome.hidden) loadPrograms();
});
window.addEventListener('hashchange', () => loadPrograms());
window.addEventListener('ikpm-session-change', () => {
  ++programsRequest;
  programsLoading = null;
  programsData = null;
  programAction = null;
  programDraftRequest = null;
  programEditing = null;
  homeProgramSection.hidden = programsEditor.hidden = true;
  programsRetry.hidden = true;
  programFields.disabled = true;
  homeProgramCard.replaceChildren();
  homeProgramTitle.textContent = 'Program Kerja';
  setHomeProgramStatus('');
  programsList.replaceChildren();
  programsStatus.textContent = '';
  programForm.reset();
  loadPrograms();
});
loadPrograms();
