const attendanceDialog = document.querySelector('#gathering-attendance');
const attendanceForm = document.querySelector('#attendance-form');
const attendanceStatus = document.querySelector('#attendance-status');
const attendanceClose = document.querySelector('#attendance-close');
const attendanceCount = document.querySelector('#attendance-count');
const attendanceInfaq = document.querySelector('#attendance-infaq');
const attendanceSubmit = attendanceForm.querySelector('button[type="submit"]');
let attendanceContext;

function setAttendanceBusy(busy) {
  attendanceCount.disabled = busy;
  attendanceInfaq.disabled = busy;
  attendanceSubmit.disabled = busy;
}

function isCurrentAttendance(context) {
  return attendanceContext === context && browserSessionToken === context.token && attendanceDialog.open;
}

if (typeof attendanceDialog.showModal === 'function') {
  gatheringHomeAttend.addEventListener('click', async () => {
    if (gatheringHomeDetails.hidden || !browserSessionReady || memberFeaturesAvailable !== true ||
        !homeGatheringEventId || attendanceDialog.open) return;

    const context = { token: browserSessionToken, eventId: homeGatheringEventId };
    attendanceContext = context;
    attendanceForm.reset();
    setAttendanceBusy(true);
    attendanceStatus.textContent = 'Memeriksa konfirmasi…';
    for (const field of ['month', 'host', 'address']) {
      document.querySelector('#attendance-' + field).textContent =
        document.querySelector('#home-gathering-' + field).textContent;
    }
    attendanceDialog.showModal();

    let canConfirm = true;
    try {
      const result = await requestApi('gathering.attendance.get', context);
      if (!isCurrentAttendance(context)) return;
      if (!result.ok) {
        canConfirm = result.error !== 'ATTENDANCE_CLOSED' && result.error !== 'SESSION_INVALID';
        attendanceStatus.textContent = canConfirm ? 'Konfirmasi lama belum bisa dimuat.' : 'Konfirmasi untuk acara ini tidak tersedia.';
        return;
      }

      if (result.attendance) {
        attendanceCount.value = result.attendance.attendeeCount;
        attendanceInfaq.value = result.attendance.estimatedInfaq ?? '';
        gatheringHomeAttend.textContent = 'Ubah konfirmasi';
        attendanceStatus.textContent = 'Konfirmasi sebelumnya sudah terisi. Kamu bisa memperbaruinya.';
      } else {
        attendanceStatus.textContent = '';
      }
    } catch {
      if (isCurrentAttendance(context)) attendanceStatus.textContent = 'Konfirmasi lama belum bisa dimuat.';
    } finally {
      if (isCurrentAttendance(context)) setAttendanceBusy(!canConfirm);
    }
  });
}

attendanceClose.addEventListener('click', () => attendanceDialog.close());
attendanceForm.addEventListener('input', () => { attendanceStatus.textContent = ''; });
attendanceForm.addEventListener('submit', async event => {
  event.preventDefault();
  const context = attendanceContext;
  if (!context || !isCurrentAttendance(context) || attendanceSubmit.disabled) return;

  const attendeeCount = attendanceCount.valueAsNumber;
  const estimatedInfaq = attendanceInfaq.value === '' ? null : Number(attendanceInfaq.value);
  if (!Number.isSafeInteger(attendeeCount) || attendeeCount < 1 ||
      (estimatedInfaq !== null && (!Number.isSafeInteger(estimatedInfaq) || estimatedInfaq < 0))) {
    attendanceStatus.textContent = 'Periksa jumlah yang hadir dan nominal infaq.';
    return;
  }

  setAttendanceBusy(true);
  attendanceStatus.textContent = 'Menyimpan konfirmasi…';
  let canConfirm = true;
  try {
    const result = await requestApi('gathering.attendance.save', { ...context, attendeeCount, estimatedInfaq });
    if (!isCurrentAttendance(context)) return;
    if (!result.ok) {
      canConfirm = result.error !== 'ATTENDANCE_CLOSED' && result.error !== 'SESSION_INVALID';
      attendanceStatus.textContent = canConfirm ? 'Konfirmasi belum tersimpan. Coba lagi.' : 'Konfirmasi untuk acara ini tidak tersedia.';
      return;
    }

    gatheringHomeAttend.textContent = 'Ubah konfirmasi';
    attendanceStatus.textContent = 'Konfirmasi kehadiran berhasil disimpan.';
  } catch {
    if (isCurrentAttendance(context)) attendanceStatus.textContent = 'Penyimpanan belum terkonfirmasi. Coba lagi.';
  } finally {
    if (isCurrentAttendance(context)) setAttendanceBusy(!canConfirm);
  }
});

attendanceDialog.addEventListener('close', () => {
  attendanceContext = undefined;
  attendanceForm.reset();
  attendanceStatus.textContent = '';
});

function closeUnavailableAttendance() {
  if (attendanceDialog.open &&
      (gatheringHome.hidden || !browserSessionReady || memberFeaturesAvailable !== true ||
       attendanceContext?.token !== browserSessionToken)) {
    attendanceDialog.close();
  }
}

window.addEventListener('hashchange', closeUnavailableAttendance);
window.addEventListener('ikpm-session-change', closeUnavailableAttendance);

const gatheringAttendeesDialog = document.querySelector('#gathering-attendees-dialog');
const gatheringAttendeesMonth = document.querySelector('#gathering-attendees-month');
const gatheringAttendeesStatus = document.querySelector('#gathering-attendees-status');
const gatheringAttendeesList = document.querySelector('#gathering-attendees-list');
const gatheringAttendeesRetry = document.querySelector('#gathering-attendees-retry');
let gatheringAttendeesRequest = 0;

function canViewGatheringAttendees() {
  return Boolean(!gatheringHome.hidden && !gatheringHomeDetails.hidden && browserSessionReady &&
    memberFeaturesAvailable === true && browserSessionToken && homeGatheringEventId);
}

async function loadGatheringAttendees() {
  if (!gatheringAttendeesDialog.open || !canViewGatheringAttendees()) return;
  const token = browserSessionToken;
  const eventId = homeGatheringEventId;
  const request = ++gatheringAttendeesRequest;
  const isCurrent = () => request === gatheringAttendeesRequest && gatheringAttendeesDialog.open &&
    token === browserSessionToken && eventId === homeGatheringEventId && canViewGatheringAttendees();
  gatheringAttendeesRetry.hidden = true;
  gatheringAttendeesList.replaceChildren();
  gatheringAttendeesStatus.textContent = 'Memuat daftar hadir…';
  try {
    const result = await requestApi('gathering.attendance.list', { token, eventId });
    if (!isCurrent()) return;
    if (!result.ok) {
      if (result.error === 'ATTENDANCE_CLOSED') {
        gatheringAttendeesStatus.textContent = 'Daftar hadir untuk acara ini sudah ditutup.';
        return;
      }
      if (result.error === 'SESSION_INVALID' || result.error === 'PROFILE_REQUIRED') {
        gatheringAttendeesStatus.textContent = 'Masuk dengan profil lengkap untuk melihat daftar hadir.';
        return;
      }
      throw new Error('Attendance list unavailable');
    }
    const attendees = result.attendees;
    if (!Array.isArray(attendees)) throw new Error('Invalid attendance list');
    gatheringAttendeesStatus.textContent = attendees.length ?
      attendees.length + ' anggota sudah konfirmasi.' : 'Belum ada anggota yang konfirmasi.';
    gatheringAttendeesList.replaceChildren(...attendees.map(({ name }) => {
      const item = document.createElement('li');
      item.textContent = name;
      return item;
    }));
  } catch {
    if (!isCurrent()) return;
    gatheringAttendeesStatus.textContent = 'Daftar hadir belum bisa dimuat.';
    gatheringAttendeesRetry.hidden = false;
  }
}

gatheringHomeAttendees.addEventListener('click', () => {
  if (!canViewGatheringAttendees() || gatheringAttendeesDialog.open ||
      typeof gatheringAttendeesDialog.showModal !== 'function') return;
  gatheringAttendeesMonth.textContent = document.querySelector('#home-gathering-month').textContent;
  gatheringAttendeesDialog.showModal();
  loadGatheringAttendees();
});
document.querySelector('#gathering-attendees-close').addEventListener('click', () => gatheringAttendeesDialog.close());
gatheringAttendeesRetry.addEventListener('click', loadGatheringAttendees);
gatheringAttendeesDialog.addEventListener('close', () => {
  if (gatheringAttendeesDialog.open) return;
  ++gatheringAttendeesRequest;
  gatheringAttendeesList.replaceChildren();
  gatheringAttendeesStatus.textContent = '';
});

function closeGatheringAttendees() {
  if (gatheringAttendeesDialog.open) gatheringAttendeesDialog.close();
}

window.addEventListener('hashchange', closeGatheringAttendees);
window.addEventListener('ikpm-session-change', closeGatheringAttendees);
