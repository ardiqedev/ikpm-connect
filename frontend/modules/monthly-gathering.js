const gatheringPage = document.querySelector('#silaturahmi');
const gatheringApplication = document.querySelector('#gathering-application');
const gatheringLocationStatus = document.querySelector('#gathering-location-status');
const gatheringForm = document.querySelector('#gathering-form');
const gatheringMonth = document.querySelector('#gathering-month');
const gatheringSubmit = gatheringForm.querySelector('button');
const gatheringSubmitStatus = document.querySelector('#gathering-submit-status');
const gatheringSchedule = document.querySelector('#gathering-schedule-list');
const gatheringScheduleStatus = document.querySelector('#gathering-schedule-status');
const myGatherings = document.querySelector('#my-gatherings');
const myGatheringsList = document.querySelector('#my-gatherings-list');
const gatheringReview = document.querySelector('#gathering-review');
const gatheringReviewStatus = document.querySelector('#gathering-review-status');
const gatheringReviewList = document.querySelector('#gathering-review-list');
const gatheringSummary = document.querySelector('#gathering-attendance-summary');
const gatheringSummaryStatus = document.querySelector('#gathering-summary-status');
const gatheringSummaryList = document.querySelector('#gathering-summary-list');
const gatheringHome = document.querySelector('#beranda');
const gatheringHomeStatus = document.querySelector('#home-gathering-status');
const gatheringHomeDetails = document.querySelector('#home-gathering-details');
const gatheringHomeAttend = document.querySelector('#home-gathering-attend');
const gatheringHomeAttendees = document.querySelector('#home-gathering-attendees');
const gatheringLocationFields = new Map([
  ['address', document.querySelector('#gathering-address')],
  ['maps_url', document.querySelector('#gathering-maps')],
]);
const editedGatheringFields = new Set();
let gatheringDraftToken = '';
let gatheringLocationState = '';
let gatheringDraftVersion = 0;
let gatheringRequestId;
let gatheringListVersion = 0;
let homeGatheringVersion = 0;
let homeGatheringEventId = '';

for (const [key, field] of gatheringLocationFields) {
  field.addEventListener('input', () => editedGatheringFields.add(key));
}

function resetGatheringDraft() {
  gatheringDraftVersion += 1;
  gatheringDraftToken = browserSessionToken;
  gatheringLocationState = '';
  gatheringRequestId = undefined;
  editedGatheringFields.clear();
  for (const field of gatheringApplication.querySelectorAll('input, textarea')) field.value = '';
  gatheringLocationStatus.textContent = '';
}

async function fillGatheringLocation() {
  if (gatheringDraftToken !== browserSessionToken) resetGatheringDraft();
  if (gatheringPage.hidden || !gatheringApplication.open || !browserSessionReady ||
      memberFeaturesAvailable !== true || !browserSessionToken || gatheringLocationState) return;

  const token = browserSessionToken;
  const version = gatheringDraftVersion;
  gatheringLocationState = 'loading';
  gatheringLocationStatus.textContent = 'Memuat alamat dari Profil Saya…';
  try {
    const result = await requestApi('profile.get', { token });
    if (version !== gatheringDraftVersion || token !== browserSessionToken) return;
    if (!result.ok || !result.profile) throw new Error('Profile unavailable');

    let filled = false;
    for (const [key, field] of gatheringLocationFields) {
      const value = result.profile[key];
      if (editedGatheringFields.has(key) || typeof value !== 'string' || !value) continue;
      field.value = value;
      filled = true;
    }
    gatheringLocationState = 'loaded';
    gatheringLocationStatus.textContent = filled
      ? 'Diisi dari Profil Saya. Kamu bisa mengubahnya untuk kegiatan ini.'
      : 'Isi atau sesuaikan alamat dan tautan Maps untuk kegiatan ini.';
  } catch {
    if (version !== gatheringDraftVersion || token !== browserSessionToken) return;
    gatheringLocationState = '';
    gatheringLocationStatus.textContent = 'Alamat profil belum bisa dimuat. Kamu tetap bisa mengisinya sendiri.';
  }
}

function gatheringMonthLabel(month) {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(month + '-15T00:00:00Z'));
}

function updateGatheringMonthMinimum(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit',
  }).formatToParts(now);
  const year = parts.find(part => part.type === 'year').value;
  const month = parts.find(part => part.type === 'month').value;
  gatheringMonth.min = year + '-' + month;
}

async function loadHomeGathering() {
  const token = browserSessionToken;
  const version = ++homeGatheringVersion;
  homeGatheringEventId = '';
  gatheringHomeAttend.disabled = true;
  gatheringHomeAttendees.disabled = true;
  gatheringHomeAttend.textContent = 'Saya akan hadir';
  if (!browserSessionReady || memberFeaturesAvailable !== true || !token) {
    gatheringHomeDetails.hidden = true;
    gatheringHomeStatus.textContent = browserSessionChecking
      ? 'Memeriksa akses jadwal…'
      : 'Masuk dan lengkapi profil untuk melihat jadwal.';
    return;
  }
  if (gatheringHome.hidden) return;

  gatheringHomeDetails.hidden = true;
  gatheringHomeStatus.textContent = 'Memuat jadwal berikutnya…';
  try {
    const result = await requestApi('gathering.list', { token });
    if (version !== homeGatheringVersion || token !== browserSessionToken) return;
    if (!result.ok || !Array.isArray(result.schedule)) throw new Error('Schedule unavailable');
    const next = result.schedule[0];
    if (!next) {
      gatheringHomeStatus.textContent = 'Belum ada jadwal yang diumumkan.';
      return;
    }
    document.querySelector('#home-gathering-month').textContent = gatheringMonthLabel(next.month);
    document.querySelector('#home-gathering-host').textContent = next.hostName;
    document.querySelector('#home-gathering-address').textContent = next.address;
    homeGatheringEventId = next.eventId ?? '';
    gatheringHomeAttend.disabled = !homeGatheringEventId;
    gatheringHomeAttendees.disabled = !homeGatheringEventId ||
      typeof document.querySelector('#gathering-attendees-dialog').showModal !== 'function';
    gatheringHomeStatus.textContent = '';
    gatheringHomeDetails.hidden = false;
  } catch {
    if (version === homeGatheringVersion && token === browserSessionToken) {
      gatheringHomeStatus.textContent = 'Jadwal belum bisa dimuat.';
    }
  }
}

function createGatheringCard(row) {
  const card = document.createElement('article');
  card.className = 'panel';
  const title = document.createElement('h3');
  title.textContent = gatheringMonthLabel(row.month);
  card.append(title);
  if (row.hostName) {
    const host = document.createElement('p');
    host.textContent = 'Tuan rumah: ' + row.hostName;
    card.append(host);
  }
  if (row.address) {
    const address = document.createElement('p');
    address.textContent = row.address;
    card.append(address);
  }
  if (row.mapsUrl && /^https:\/\/[^\s]+$/i.test(row.mapsUrl)) {
    const link = document.createElement('a');
    link.href = row.mapsUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Buka Google Maps';
    card.append(link);
  }
  if (row.notes) {
    const notes = document.createElement('p');
    notes.textContent = 'Catatan: ' + row.notes;
    card.append(notes);
  }
  if (row.status) {
    const outcomes = { PENDING: 'Menunggu persetujuan', APPROVED: 'Disetujui', REJECTED: 'Ditolak' };
    const status = document.createElement('p');
    status.textContent = outcomes[row.status];
    card.append(status);
  }
  return card;
}

function createGatheringReviewCard(row) {
  const card = createGatheringCard(row);
  const actions = document.createElement('div');
  actions.className = 'gathering-review-actions';
  for (const [decision, title] of [['APPROVED', 'Setujui'], ['REJECTED', 'Tolak']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = title;
    button.addEventListener('click', async () => {
      const token = browserSessionToken;
      for (const child of actions.children) child.disabled = true;
      gatheringReviewStatus.textContent = 'Menyimpan keputusan…';
      try {
        const result = await requestApi('gathering.decide', { token, requestId: row.requestId, decision });
        if (token !== browserSessionToken) return;
        if (!result.ok) {
          const messages = {
            REQUEST_ALREADY_DECIDED: 'Pengajuan ini sudah ditinjau pengurus lain.',
            GATHERING_MONTH_ALREADY_APPROVED: 'Tuan rumah untuk ' + gatheringMonthLabel(row.month) + ' sudah disetujui. Pengajuan ini masih menunggu.',
            GATHERING_MONTH_PASSED: 'Bulan kegiatan sudah lewat. Pengajuan ini hanya bisa ditolak.',
          };
          gatheringReviewStatus.textContent = messages[result.error] || 'Keputusan belum tersimpan.';
          return;
        }
        await loadGatherings(decision === 'APPROVED' ? 'Pengajuan disetujui.' : 'Pengajuan ditolak.');
      } catch {
        if (token === browserSessionToken) gatheringReviewStatus.textContent = 'Keputusan belum tersimpan.';
      } finally {
        for (const child of actions.children) child.disabled = false;
      }
    });
    actions.append(button);
  }
  card.append(actions);
  return card;
}

function renderAttendanceSummary(summary) {
  if (!Array.isArray(summary)) {
    gatheringSummaryList.replaceChildren();
    gatheringSummaryStatus.textContent = 'Rekap bulanan belum bisa dimuat.';
    return;
  }
  const number = new Intl.NumberFormat('id-ID');
  const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
  gatheringSummaryList.replaceChildren(...summary.map(row => {
    const card = document.createElement('article');
    card.className = 'panel';
    const heading = document.createElement('h3');
    heading.textContent = gatheringMonthLabel(row.month);
    const values = document.createElement('dl');
    values.className = 'gathering-summary-values';
    for (const [label, value] of [['Perkiraan hadir', number.format(BigInt(row.attendeeCount)) + ' orang'],
      ['Perkiraan infaq', rupiah.format(BigInt(row.estimatedInfaq))]]) {
      const item = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      item.append(term, detail);
      values.append(item);
    }
    card.append(heading, values);
    return card;
  }));
  gatheringSummaryStatus.textContent = summary.length ? '' : 'Belum ada acara yang disetujui.';
}

async function loadGatherings(reviewMessage = '') {
  const token = browserSessionToken;
  const version = ++gatheringListVersion;
  gatheringReview.hidden = !browserSessionIsAdmin || !browserSessionReady;
  gatheringSummary.hidden = gatheringReview.hidden;
  if (gatheringPage.hidden || !browserSessionReady || memberFeaturesAvailable !== true || !token) return;

  gatheringScheduleStatus.textContent = 'Memuat jadwal…';
  try {
    const [result, review] = await Promise.all([
      requestApi('gathering.list', { token }),
      browserSessionIsAdmin ? requestApi('gathering.review', { token }) : null,
    ]);
    if (version !== gatheringListVersion || token !== browserSessionToken) return;
    if (!result.ok) throw new Error('Schedule unavailable');

    gatheringSchedule.replaceChildren(...result.schedule.map(createGatheringCard));
    gatheringScheduleStatus.textContent = result.schedule.length ? '' : 'Belum ada jadwal yang diumumkan.';
    myGatheringsList.replaceChildren(...result.mine.map(createGatheringCard));
    myGatherings.hidden = !result.mine.length;
    renderGatheringInfaq(result.hostInfaq, review?.ok ? review.infaq : []);
    if (review) {
      if (!review.ok) {
        gatheringReviewList.replaceChildren();
        gatheringReviewStatus.textContent = 'Daftar persetujuan belum bisa dimuat.';
        renderAttendanceSummary(null);
      } else {
        gatheringReviewList.replaceChildren(...review.requests.map(createGatheringReviewCard));
        gatheringReviewStatus.textContent = reviewMessage || (review.requests.length ? '' : 'Belum ada pengajuan menunggu.');
        renderAttendanceSummary(review.attendanceSummary);
      }
    }
  } catch {
    if (version !== gatheringListVersion || token !== browserSessionToken) return;
    gatheringScheduleStatus.textContent = 'Jadwal belum bisa dimuat. Buka ulang halaman untuk mencoba lagi.';
    if (browserSessionIsAdmin) {
      gatheringReviewStatus.textContent = 'Daftar persetujuan belum bisa dimuat.';
      renderAttendanceSummary(null);
    }
  }
}

gatheringForm.addEventListener('submit', async event => {
  event.preventDefault();
  const token = browserSessionToken;
  if (!token || !browserSessionReady || memberFeaturesAvailable !== true || gatheringSubmit.disabled) return;
  updateGatheringMonthMinimum();
  if (gatheringMonth.value && gatheringMonth.value < gatheringMonth.min) {
    gatheringSubmitStatus.textContent = 'Pilih bulan ini atau bulan berikutnya.';
    gatheringMonth.focus();
    return;
  }
  gatheringSubmit.disabled = true;
  gatheringSubmitStatus.textContent = 'Mengirim pengajuan…';
  try {
    gatheringRequestId ??= crypto.randomUUID();
    const result = await requestApi('gathering.submit', {
      token, requestId: gatheringRequestId,
      month: gatheringMonth.value,
      address: gatheringLocationFields.get('address').value,
      maps_url: gatheringLocationFields.get('maps_url').value,
      notes: document.querySelector('#gathering-notes').value,
    });
    if (token !== browserSessionToken) return;
    if (!result.ok) {
      const messages = {
        INVALID_GATHERING: 'Periksa bulan, alamat, dan tautan Google Maps.',
        GATHERING_MONTH_PASSED: 'Bulan tersebut sudah lewat. Pilih bulan ini atau bulan berikutnya.',
      };
      if (result.error === 'GATHERING_MONTH_PASSED') updateGatheringMonthMinimum();
      gatheringSubmitStatus.textContent = messages[result.error] || 'Pengajuan belum terkonfirmasi. Coba lagi dengan isian yang sama.';
      return;
    }
    gatheringApplication.open = false;
    resetGatheringDraft();
    gatheringSubmitStatus.textContent = 'Pengajuan terkirim. Cek statusnya di Pengajuan saya.';
    await loadGatherings();
  } catch {
    if (token === browserSessionToken) gatheringSubmitStatus.textContent = 'Pengajuan belum terkonfirmasi. Coba lagi dengan isian yang sama.';
  } finally {
    gatheringSubmit.disabled = false;
  }
});

gatheringApplication.addEventListener('toggle', () => {
  if (gatheringApplication.open) updateGatheringMonthMinimum();
  fillGatheringLocation();
});
window.addEventListener('hashchange', () => {
  fillGatheringLocation();
  loadGatherings();
  loadHomeGathering();
});
window.addEventListener('ikpm-session-change', () => {
  if (!browserSessionReady) {
    gatheringSchedule.replaceChildren();
    gatheringReviewList.replaceChildren();
    gatheringSummaryList.replaceChildren();
    myGatheringsList.replaceChildren();
    myGatherings.hidden = true;
    gatheringReview.hidden = true;
    gatheringSummary.hidden = true;
    gatheringSummaryStatus.textContent = '';
    renderGatheringInfaq([], []);
    gatheringSubmitStatus.textContent = '';
    if (!browserSessionChecking) resetGatheringDraft();
  }
  fillGatheringLocation();
  loadGatherings();
  loadHomeGathering();
});
gatheringSubmit.disabled = false;
updateGatheringMonthMinimum();
fillGatheringLocation();
loadGatherings();
loadHomeGathering();
