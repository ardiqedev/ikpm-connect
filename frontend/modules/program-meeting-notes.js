const programNotesPage = document.querySelector('#notulen-rapat');
const programNotesProgram = document.querySelector('#program-notes-program');
const programNotesMeeting = document.querySelector('#program-notes-meeting');
const programNotesStatus = document.querySelector('#program-notes-status');
const programNotesRetry = document.querySelector('#program-notes-retry');
const programNotesFinal = document.querySelector('#program-notes-final');
const programNotesContributions = document.querySelector('#program-notes-contributions');
const programNotesList = document.querySelector('#program-notes-list');
const programNoteForm = document.querySelector('#program-note-form');
const programNoteText = document.querySelector('#program-note-text');
const programNotesFinalize = document.querySelector('#program-notes-finalize');
const programFinalNoteForm = document.querySelector('#program-final-note-form');
const programFinalNoteText = document.querySelector('#program-final-note-text');
let programNotesSelection = { programId: '', meetingId: '' };
let programNotesData = null;
let programNotesRequest = 0;
let programNotesBusy = false;
const programNoteDrafts = new Map();

function programNoteDraftKey() {
  const { programId, meetingId } = programNotesSelection;
  return programId && meetingId ? programId + '/' + meetingId : '';
}

function keepProgramNoteDraft() {
  const key = programNoteDraftKey();
  if (!key || !programNotesData || programNotesData.final) return;
  const draft = programNoteDrafts.get(key) ?? {};
  if (programNoteText.value !== programNoteContent(programNotesData.own)) {
    draft.own = { text: programNoteText.value, revision: draft.own?.revision ?? programNotesData.own?.revision ?? '' };
  } else {
    delete draft.own;
  }
  if (programNotesData.canFinalize && programFinalNoteText.value.trim()) {
    draft.final = { text: programFinalNoteText.value, revision: draft.final?.revision ?? programNotesData.notesRevision };
  } else {
    delete draft.final;
  }
  if (draft.own || draft.final) programNoteDrafts.set(key, draft);
  else programNoteDrafts.delete(key);
}

function openProgramMeetingNotes(programId, meetingId) {
  keepProgramNoteDraft();
  programNotesSelection = { programId, meetingId };
  if (location.hash === '#notulen-rapat') loadProgramNotePrograms();
  else location.hash = '#notulen-rapat';
}

function programNoteContent(note) {
  if (!note) return '';
  return [note.discussion, note.decisions && 'Keputusan\n' + note.decisions,
    note.followUp && 'Tindak lanjut\n' + note.followUp].filter(Boolean).join('\n\n');
}

function programNoteCard(title, note) {
  const card = document.createElement('article');
  card.className = 'program-note';
  card.append(programText('h4', title), programText('p', programNoteContent(note)));
  return card;
}

function renderProgramNotes(data) {
  programNotesData = data;
  programNoteForm.hidden = !data || Boolean(data.final);
  programNotesFinalize.hidden = !data?.canFinalize;
  if (!data?.canFinalize) programNotesFinalize.open = false;
  programNotesContributions.hidden = !data;
  programNotesFinal.hidden = !data?.final;
  programNotesFinal.replaceChildren(...(data?.final ? [programNoteCard('Notulen final', data.final)] : []));
  const entries = data ? (data.notes.length ? data.notes.map(note => programNoteCard(note.author, note)) :
    [programText('p', 'Belum ada catatan dari pengurus.')]) : [];
  programNotesList.replaceChildren(...entries);
  const key = programNoteDraftKey();
  const draft = programNoteDrafts.get(key);
  if (data?.final) programNoteDrafts.delete(key);
  if (data && !data.final && draft?.own?.text === programNoteContent(data.own)) delete draft.own;
  if (data && !data.canFinalize && draft) delete draft.final;
  programNoteText.value = data && !data.final ? draft?.own?.text ?? programNoteContent(data.own) : '';
  programFinalNoteText.value = data?.canFinalize ? draft?.final?.text ?? '' : '';
  updateProgramNotesControls();
}

function updateProgramNotesControls() {
  programNotesProgram.disabled = programNotesBusy || !programNotesProgram.value;
  programNotesMeeting.disabled = programNotesBusy || !programNotesMeeting.value;
  programNotesRetry.disabled = programNotesBusy;
  programNoteForm.querySelector('fieldset').disabled = programNotesBusy || !programNotesData || Boolean(programNotesData.final);
  programFinalNoteForm.querySelector('fieldset').disabled = programNotesBusy || !programNotesData?.canFinalize;
}

function programNotesAvailable() {
  return !programNotesPage.hidden && memberFeaturesAvailable === true && Boolean(browserSessionToken);
}

async function runProgramNotes(activity, operation, apply) {
  if (!programNotesAvailable() || programNotesBusy) return;
  const token = browserSessionToken;
  const request = ++programNotesRequest;
  const isCurrent = () => request === programNotesRequest && token === browserSessionToken;
  programNotesBusy = true;
  programNotesStatus.textContent = activity;
  programNotesRetry.hidden = true;
  updateProgramNotesControls();
  try {
    const call = async (action, data = {}) => {
      const result = await requestApi(action, { token, ...data });
      if (!result.ok) throw new Error(result.error || 'NOTES_ERROR');
      return result;
    };
    const result = await operation(call);
    if (isCurrent() && programNotesAvailable()) apply(result);
  } catch (error) {
    if (!isCurrent() || !programNotesAvailable()) return;
    const errors = {
      FORBIDDEN: 'Notulen ini hanya tersedia untuk pengurus aktif yang berwenang.',
      INVALID_MEETING_NOTE: 'Isi catatan sesuai batas karakter.',
      MEETING_NOTES_CHANGED: 'Catatan sudah berubah. Muat ulang untuk melihat versi terbaru.',
      MEETING_FINALIZED: 'Rapat ini sudah memiliki notulen final. Muat ulang untuk melihatnya.',
    };
    if (error.message === 'FORBIDDEN') {
      programNoteDrafts.delete(programNoteDraftKey());
      renderProgramNotes(null);
    }
    programNotesStatus.textContent = errors[error.message] ?? 'Notulen belum bisa dimuat atau disimpan. Coba lagi.';
    programNotesRetry.hidden = ['FORBIDDEN', 'INVALID_MEETING_NOTE'].includes(error.message);
  } finally {
    if (isCurrent()) {
      programNotesBusy = false;
      updateProgramNotesControls();
    }
  }
}

function loadProgramNotePrograms() {
  if (!programNotesAvailable() || programNotesBusy) return;
  const selection = { ...programNotesSelection };
  programNotesProgram.replaceChildren();
  programNotesMeeting.replaceChildren();
  renderProgramNotes(null);
  runProgramNotes('Memuat pilihan rapat…', async call => {
    const { programs } = await call('program.list');
    const available = programs.filter(program => program.canViewMeetings === true);
    const selected = available.find(program => program.id === selection.programId) ?? available[0];
    const result = selected ? await call('program.meetings.list', { programId: selected.id }) : { meetings: [] };
    const meeting = result.meetings.find(item => item.id === selection.meetingId) ?? result.meetings[0];
    const notes = meeting ? await call('program.meetings.notes', { programId: selected.id, id: meeting.id }) : null;
    return { available, selected, meetings: result.meetings, meeting, notes };
  }, result => {
    programNotesProgram.replaceChildren(...result.available.map(program => new Option(program.title, program.id)));
    if (result.selected) programNotesProgram.value = result.selected.id;
    showProgramNoteMeetings(result);
  });
}

function showProgramNoteMeetings({ selected, meetings, meeting, notes }) {
  programNotesSelection = { programId: selected?.id ?? '', meetingId: meeting?.id ?? '' };
  programNotesMeeting.replaceChildren(...meetings.map(item => new Option(item.title + ' · ' + programMeetingDate(item), item.id)));
  if (meeting) programNotesMeeting.value = meeting.id;
  renderProgramNotes(notes);
  const draft = programNoteDrafts.get(programNoteDraftKey());
  programNotesStatus.textContent = !selected ? 'Belum ada program yang bisa kamu buka sebagai pengurus.' :
    !meeting ? 'Belum ada rapat untuk program ini.' : notes.final ? 'Notulen sudah final.' :
      draft?.own || draft?.final ? 'Draf di tab ini dipulihkan. Klik Simpan jika sudah siap.' : '';
}

programNotesProgram.addEventListener('change', () => {
  const programId = programNotesProgram.value;
  keepProgramNoteDraft();
  programNotesSelection = { programId, meetingId: '' };
  loadProgramNotePrograms();
});

programNotesMeeting.addEventListener('change', () => {
  keepProgramNoteDraft();
  programNotesSelection.meetingId = programNotesMeeting.value;
  loadProgramNotePrograms();
});

function saveProgramMeetingNote(finalize) {
  if (!programNotesData || programNotesData.final || (finalize && !programNotesData.canFinalize) || programNotesBusy) return;
  const { programId, meetingId: id } = programNotesSelection;
  const text = (finalize ? programFinalNoteText : programNoteText).value.trim();
  if (!text) {
    programNotesStatus.textContent = 'Isi catatan rapat terlebih dahulu.';
    return;
  }
  if (finalize && !window.confirm('Tetapkan notulen final dan tutup pengisian catatan?')) return;
  keepProgramNoteDraft();
  const key = programNoteDraftKey();
  const draft = programNoteDrafts.get(key);
  const fields = { programId, id, discussion: text, decisions: '', followUp: '',
    revision: finalize ? draft?.final?.revision ?? programNotesData.notesRevision :
      draft?.own?.revision ?? programNotesData.own?.revision ?? '' };
  runProgramNotes(finalize ? 'Menetapkan notulen final…' : 'Menyimpan catatan…', async call => {
    await call(finalize ? 'program.meetings.finalize' : 'program.meetings.saveNote', fields);
    return call('program.meetings.notes', { programId, id });
  }, data => {
    if (finalize) programNoteDrafts.delete(key);
    else if (draft) delete draft.own;
    renderProgramNotes(data);
    programNotesStatus.textContent = finalize ? 'Notulen sudah final.' : 'Catatan berhasil disimpan.';
  });
}
programNoteForm.addEventListener('submit', event => {
  event.preventDefault();
  saveProgramMeetingNote(false);
});
programFinalNoteForm.addEventListener('submit', event => {
  event.preventDefault();
  saveProgramMeetingNote(true);
});
programNotesRetry.addEventListener('click', () => {
  keepProgramNoteDraft();
  const { programId, meetingId: id } = programNotesSelection;
  if (!id || !programNotesMeeting.options.length) {
    loadProgramNotePrograms();
    return;
  }
  runProgramNotes('Memuat notulen…', call => call('program.meetings.notes', { programId, id }), data => {
    const draft = programNoteDrafts.get(programNoteDraftKey());
    if (draft?.own) draft.own.revision = data.own?.revision ?? '';
    if (draft?.final) draft.final.revision = data.notesRevision;
    renderProgramNotes(data);
    programNotesStatus.textContent = data.final ? 'Notulen sudah final.' :
      draft?.own || draft?.final ? 'Catatan dimuat ulang. Tinjau isianmu sebelum menyimpannya kembali.' : '';
  });
});
window.addEventListener('hashchange', () => {
  keepProgramNoteDraft();
  ++programNotesRequest;
  programNotesBusy = false;
  if (programNotesAvailable()) loadProgramNotePrograms();
  else renderProgramNotes(null);
});
window.addEventListener('ikpm-session-change', () => {
  programNoteDrafts.clear();
  ++programNotesRequest;
  programNotesBusy = false;
  programNotesSelection = { programId: '', meetingId: '' };
  programNotesProgram.replaceChildren();
  programNotesMeeting.replaceChildren();
  renderProgramNotes(null);
  loadProgramNotePrograms();
});
loadProgramNotePrograms();
