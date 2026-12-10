const programMeetingDialog = document.querySelector('#program-meeting-dialog');
const programMeetingName = document.querySelector('#program-meeting-name');
const programMeetingStatus = document.querySelector('#program-meeting-status');
const programMeetingRetry = document.querySelector('#program-meeting-retry');
const programMeetingPicker = document.querySelector('#program-meeting-picker');
const programMeetingCreate = document.querySelector('#program-meeting-create');
const programMeetingForm = document.querySelector('#program-meeting-form');
const programMeetingDetail = document.querySelector('#program-meeting-detail');
let programMeetingContext = null;

function isCurrentProgramMeeting(context) {
  return context === programMeetingContext && context.token === browserSessionToken && programMeetingDialog.open;
}

function updateProgramMeetingControls(context) {
  const disabled = !context.loaded || context.busy;
  programMeetingForm.querySelector('fieldset').disabled = disabled;
  for (const control of programMeetingPicker.elements) control.disabled = disabled;
  programMeetingRetry.disabled = context.busy;
}

function programMeetingDate(meeting) {
  const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(meeting.date + 'T12:00:00Z'));
  return date + ' · ' + meeting.time + ' WIB';
}

function renderProgramMeeting(context) {
  const { meeting } = context;
  const picker = programMeetingPicker.elements.meeting;
  picker.replaceChildren(...context.meetings.map(item =>
    new Option(item.title + ' · ' + programMeetingDate(item), item.id)));
  if (meeting) picker.value = meeting.id;
  programMeetingPicker.hidden = !context.meetings.length;
  programMeetingCreate.hidden = !context.canManage;
  programMeetingDetail.hidden = !meeting;
  if (meeting) {
    document.querySelector('#program-meeting-detail-title').textContent = meeting.title;
    document.querySelector('#program-meeting-agenda').textContent =
      programMeetingDate(meeting) + ' · ' + meeting.location + '\n' + meeting.agenda;
  }
}

async function runProgramMeetingRequest(context, action, data, activity, onSuccess) {
  if (!isCurrentProgramMeeting(context) || context.busy) return;
  context.busy = true;
  programMeetingRetry.hidden = true;
  updateProgramMeetingControls(context);
  programMeetingStatus.textContent = activity;
  try {
    const result = await requestApi(action, { ...data, token: context.token, programId: context.programId });
    if (!isCurrentProgramMeeting(context)) return;
    if (!result.ok) {
      const errors = {
        FORBIDDEN: 'Akses rapat tidak tersedia untuk akun ini.',
        INVALID_MEETING: 'Periksa judul, agenda, waktu, dan tempat rapat.',
        MEETING_CONFLICT: 'Draf rapat sudah tersimpan dengan isian lain. Muat ulang daftar rapat.',
      };
      if (action === 'program.meetings.create' && result.error === 'INVALID_MEETING') context.draft = null;
      if (result.error === 'FORBIDDEN') context.loaded = false;
      programMeetingStatus.textContent = errors[result.error] ?? 'Permintaan gagal. Coba lagi.';
      programMeetingRetry.hidden = result.error === 'FORBIDDEN' || (action !== 'program.meetings.list' &&
        result.error !== 'MEETING_CONFLICT');
      return;
    }
    onSuccess(result);
  } catch {
    if (isCurrentProgramMeeting(context)) {
      programMeetingStatus.textContent = 'Hasil belum terkonfirmasi. Coba lagi dengan isian yang sama.';
      programMeetingRetry.hidden = false;
    }
  } finally {
    context.busy = false;
    if (isCurrentProgramMeeting(context)) updateProgramMeetingControls(context);
  }
}

function loadProgramMeetings() {
  const context = programMeetingContext;
  if (!context) return;
  runProgramMeetingRequest(context, 'program.meetings.list', {}, 'Memuat rapat…', result => {
    if (!Array.isArray(result.meetings)) throw new Error('Invalid meeting list');
    context.loaded = true;
    context.canManage = result.canManage === true;
    context.meetings = result.meetings;
    if (context.draft && context.meetings.some(item => item.id === context.draft.id)) {
      programMeetingForm.reset();
    }
    context.draft = null;
    context.meeting = context.meetings.find(item => item.id === context.meeting?.id) ?? context.meetings[0];
    programMeetingCreate.open = !context.meetings.length;
    renderProgramMeeting(context);
    programMeetingStatus.textContent = context.meetings.length ? '' : 'Belum ada rapat untuk program ini.';
  });
}

function openProgramMeetings(program) {
  if (!program.canViewMeetings || !browserSessionToken || programMeetingDialog.open ||
      typeof programMeetingDialog.showModal !== 'function') return;
  programMeetingContext = { programId: program.id, token: browserSessionToken, meetings: [], busy: false, loaded: false };
  programMeetingName.textContent = program.title + ' · ' + program.group;
  programMeetingPicker.hidden = programMeetingCreate.hidden = programMeetingDetail.hidden = true;
  programMeetingDialog.showModal();
  loadProgramMeetings();
}

programMeetingPicker.addEventListener('submit', event => {
  event.preventDefault();
  const context = programMeetingContext;
  if (!context?.loaded || context.busy) return;
  context.meeting = context.meetings.find(item => item.id === programMeetingPicker.elements.meeting.value);
  programMeetingCreate.open = false;
  programMeetingStatus.textContent = '';
  renderProgramMeeting(context);
});

programMeetingForm.addEventListener('submit', event => {
  event.preventDefault();
  const context = programMeetingContext;
  if (!context?.loaded || !context.canManage || context.busy) return;
  const fields = Object.fromEntries(new FormData(programMeetingForm));
  const signature = JSON.stringify(fields);
  if (context.draft && context.draft.signature !== signature) {
    programMeetingStatus.textContent = 'Isian berubah. Muat ulang daftar untuk memeriksa percobaan sebelumnya.';
    programMeetingRetry.hidden = false;
    return;
  }
  context.draft ??= { id: crypto.randomUUID(), signature };
  runProgramMeetingRequest(context, 'program.meetings.create', { ...fields, id: context.draft.id }, 'Menyimpan rapat…', result => {
    context.meetings = [result.meeting, ...context.meetings.filter(item => item.id !== result.meeting.id)];
    context.meeting = result.meeting;
    context.draft = null;
    programMeetingForm.reset();
    programMeetingCreate.open = false;
    renderProgramMeeting(context);
    programMeetingStatus.textContent = 'Rapat tersimpan.';
    programMeetingDialog.scrollTop = 0;
  });
});

programMeetingRetry.addEventListener('click', loadProgramMeetings);
document.querySelector('#program-open-notes').addEventListener('click', () => {
  if (programMeetingContext?.meeting) {
    openProgramMeetingNotes(programMeetingContext.programId, programMeetingContext.meeting.id);
  }
});
programMeetingDialog.addEventListener('close', () => {
  if (programMeetingDialog.open) return;
  programMeetingContext = null;
  programMeetingName.textContent = programMeetingStatus.textContent = '';
  programMeetingForm.reset();
  programMeetingPicker.elements.meeting.replaceChildren();
  document.querySelector('#program-meeting-detail-title').textContent = '';
  document.querySelector('#program-meeting-agenda').textContent = '';
});
function closeProgramMeetings() {
  if (programMeetingDialog.open) programMeetingDialog.close();
}
window.addEventListener('hashchange', closeProgramMeetings);
window.addEventListener('ikpm-session-change', closeProgramMeetings);
