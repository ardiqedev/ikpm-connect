const infaqAdmin = document.querySelector('#gathering-infaq-admin');
const infaqHost = document.querySelector('#gathering-infaq-host');
const infaqAdminList = document.querySelector('#gathering-infaq-admin-list');
const infaqHostList = document.querySelector('#gathering-infaq-host-list');
const infaqRupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const infaqDate = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });

function infaqValue(value) {
  return /^\d+$/.test(value) ? infaqRupiah.format(BigInt(value)) : 'Belum dicatat';
}

function infaqLine(label, value) {
  const line = document.createElement('p');
  line.textContent = label + ': ' + value;
  return line;
}

function attachInfaqAction(form, action, eventId, readValues, confirmation) {
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  form.append(status);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const token = browserSessionToken;
    const button = form.querySelector('button');
    if (!token || button.disabled) return;
    const values = readValues();
    button.disabled = true;
    status.textContent = 'Menyimpan…';
    try {
      const result = await requestApi(action, { token, eventId, ...values });
      if (token !== browserSessionToken) return;
      if (!result.ok) {
        const messages = {
          INVALID_INFAQ: 'Periksa nominal atau tanggal penyerahan.',
          INFAQ_TOTAL_CHANGED: 'Total infaq berubah. Buka ulang halaman sebelum menyerahkan.',
          INFAQ_ALREADY_HANDED: 'Penyerahan acara ini sudah tercatat.',
        };
        status.textContent = messages[result.error] ?? 'Perubahan belum tersimpan.';
        return;
      }
      status.textContent = confirmation;
      await loadGatherings();
    } catch {
      if (token === browserSessionToken) status.textContent = 'Perubahan belum terkonfirmasi. Coba lagi.';
    } finally {
      button.disabled = false;
    }
  });
}

function infaqActionForm(title, inputLabel, inputType, value = '') {
  const form = document.createElement('form');
  form.method = 'post';
  form.className = 'infaq-form';
  let input;
  if (inputType) {
    const label = document.createElement('label');
    label.textContent = inputLabel;
    input = document.createElement('input');
    input.type = inputType;
    input.value = value;
    input.required = true;
    if (inputType === 'number') {
      input.min = '0';
      input.step = '1';
      input.inputMode = 'numeric';
    }
    label.append(input);
    form.append(label);
  }
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'button';
  button.textContent = title;
  form.append(button);
  return { form, input };
}

function renderInfaqCard(row, admin) {
  const card = document.createElement('article');
  card.className = 'panel';
  const heading = document.createElement('h3');
  heading.textContent = gatheringMonthLabel(row.month);
  card.append(heading);
  if (admin) {
    card.append(infaqLine('Tuan rumah', row.hostName), infaqLine('Perkiraan infaq', infaqValue(row.estimated)),
      infaqLine('Infaq terkumpul', infaqValue(row.collected)));
  }

  if (row.handedOn) {
    const date = infaqDate.format(new Date(row.handedOn + 'T00:00:00Z'));
    card.append(infaqLine('Diserahkan', infaqValue(row.handedAmount) + ' · ' + date));
    const status = document.createElement('p');
    status.textContent = row.received ? 'Sudah diterima tuan rumah.' : 'Menunggu konfirmasi tuan rumah.';
    card.append(status);
    if (!admin && !row.received) {
      const { form } = infaqActionForm('Sudah diterima');
      attachInfaqAction(form, 'gathering.infaq.confirm', row.eventId, () => ({}), 'Penerimaan tercatat.');
      card.append(form);
    }
  } else if (admin) {
    const { form, input } = infaqActionForm('Simpan total', 'Nominal terkumpul (Rp)', 'number', row.collected);
    attachInfaqAction(form, 'gathering.infaq.record', row.eventId,
      () => ({ amount: input.valueAsNumber }), 'Total infaq tersimpan.');
    card.append(form);
    if (Number(row.collected) > 0) {
      const handover = infaqActionForm('Catat penyerahan ' + infaqValue(row.collected), 'Tanggal penyerahan', 'date');
      attachInfaqAction(handover.form, 'gathering.infaq.handover', row.eventId,
        () => ({ date: handover.input.value, expectedAmount: row.collected }), 'Penyerahan tercatat.');
      card.append(handover.form);
    }
  }
  return card;
}

function renderGatheringInfaq(hostRows = [], adminRows = []) {
  infaqAdmin.hidden = !browserSessionIsAdmin || !Array.isArray(adminRows) || !adminRows.length;
  infaqHost.hidden = !Array.isArray(hostRows) || !hostRows.length;
  infaqAdminList.replaceChildren(...(infaqAdmin.hidden ? [] : adminRows.map(row => renderInfaqCard(row, true))));
  infaqHostList.replaceChildren(...(infaqHost.hidden ? [] : hostRows.map(row => renderInfaqCard(row, false))));
}
