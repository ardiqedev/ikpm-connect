const organizationPage = document.querySelector('#struktur');
const organizationPicker = document.querySelector('#organization-period-picker');
const organizationPeriod = document.querySelector('#organization-period');
const organizationStatus = document.querySelector('#organization-status');
const organizationRetry = document.querySelector('#organization-retry');
const organizationPanels = document.querySelector('#organization-groups');
const organizationAdmin = document.querySelector('#organization-admin');
const organizationForm = document.querySelector('#organization-form');
const organizationNew = document.querySelector('#organization-new');
const organizationSaveStatus = document.querySelector('#organization-save-status');
const organizationSections = [
  ['Pengurus inti', ['Penasihat', 'Ketua', 'Sekretaris', 'Bendahara']],
  ['Bidang', ['Bidang Dakwah', 'Bidang Pendidikan', 'Bidang Humas', 'Bidang Usaha Ekonomi',
    'Bidang Keputrian', 'Bidang Pengkaderan']]
];
const organizationGroupNames = new Map(organizationSections.flatMap(([, groups]) =>
  groups.map(group => [group.toLowerCase(), group])));
organizationGroupNames.set('penasehat', 'Penasihat');
let organizationPeriods = [];
let organizationRevision = '';
let organizationLoad = 0;

function organizationPeriodLabel(period) {
  return period.replace('-', '–');
}

function parseOrganizationRoster(roster) {
  let group;
  const entries = [];
  for (const [index, raw] of roster.split(/\r?\n/).entries()) {
    const line = raw.trim().replace(/\\+$/, '').replace(/\\\*/g, '*').trim()
      .replace(/^\*+|\*+$/g, '').replace(/✅\s*$/, '').trim();
    if (!line || /^(susunan formatur\b|periode\b)/i.test(line)) continue;
    const heading = organizationGroupNames.get(line.toLowerCase().replace(/:$/, '').trim());
    if (heading) {
      group = heading;
      continue;
    }
    const numbered = line.match(/^\d+\\?[.)]\s+(.+)$/);
    const yearOnly = line.match(/^((?:19|20)\d{2})(?:\s+\(\d+\))?$/);
    const previous = entries[entries.length - 1];
    if (yearOnly && previous && previous.group === group && !previous.alumniYear) {
      previous.alumniYear = yearOnly[1];
      continue;
    }
    if (!group || !numbered) throw new Error('Periksa judul kelompok atau nomor urut di baris ' + (index + 1) + '.');
    const [, name, year = ''] = numbered[1].match(/^(.+?)(?:\s+((?:19|20)\d{2}(?:\s*[-–]\s*(?:19|20)\d{2})?))?$/);
    entries.push({ group, name, alumniYear: year.replace(/\s/g, '').replace('–', '-') });
  }
  if (!entries.length) throw new Error('Tambahkan setidaknya satu nama pengurus.');
  return entries;
}

function serializeOrganizationRoster(entries) {
  return [...new Set(entries.map(entry => entry.group))].map(group => [
    group,
    ...entries.filter(entry => entry.group === group).map(({ name, alumniYear }, i) =>
      (i + 1) + '. ' + [name, alumniYear].filter(Boolean).join(' '))
  ].join('\n')).join('\n\n');
}

function fillOrganizationEditor(roster) {
  organizationRevision = roster?.revision || '';
  organizationForm.elements.period.value = roster?.period || '';
  organizationForm.elements.period.readOnly = Boolean(roster);
  organizationForm.elements.roster.value = roster ? serializeOrganizationRoster(roster.entries) : '';
  organizationSaveStatus.textContent = '';
}

function renderOrganization() {
  const roster = organizationPeriods.find(item => item.period === organizationPeriod.value);
  organizationPanels.replaceChildren();
  organizationStatus.textContent = roster ? '' : 'Belum ada susunan formatur.';
  if (browserSessionIsAdmin) fillOrganizationEditor(roster);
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
        item.textContent = entry.name;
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

function showOrganizationPeriods(period) {
  organizationPeriods.sort((a, b) => b.period.localeCompare(a.period));
  organizationPeriod.replaceChildren(...organizationPeriods.map(item =>
    new Option(organizationPeriodLabel(item.period), item.period)));
  if (organizationPeriods.some(item => item.period === period)) organizationPeriod.value = period;
  organizationPicker.hidden = !organizationPeriods.length;
  organizationAdmin.hidden = !browserSessionIsAdmin;
  renderOrganization();
}

async function loadOrganization() {
  if (organizationPage.hidden || memberFeaturesAvailable !== true || organizationForm.elements.roster.disabled) return;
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

organizationPeriod.addEventListener('change', renderOrganization);
organizationRetry.addEventListener('click', loadOrganization);
organizationNew.addEventListener('click', () => {
  fillOrganizationEditor();
  organizationForm.elements.period.focus();
});
organizationForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!browserSessionIsAdmin || memberFeaturesAvailable !== true) return;
  const period = organizationForm.elements.period.value.trim().replace('–', '-');
  if (!/^20\d{2}-20\d{2}$/.test(period) || period.slice(0, 4) > period.slice(5)) {
    organizationSaveStatus.textContent = 'Isi periode dengan tahun awal dan akhir, misalnya 2026-2030.';
    return;
  }
  let entries;
  try {
    entries = parseOrganizationRoster(organizationForm.elements.roster.value);
  } catch (error) {
    organizationSaveStatus.textContent = error.message;
    return;
  }
  const request = ++organizationLoad;
  const token = browserSessionToken;
  const controls = [...organizationForm.elements, organizationPeriod];
  for (const control of controls) control.disabled = true;
  organizationSaveStatus.textContent = 'Menyimpan susunan…';
  try {
    const result = await requestApi('structure.save', { token, period, entries, revision: organizationRevision });
    if (request !== organizationLoad || token !== browserSessionToken) return;
    if (result.error === 'STRUCTURE_CHANGED') {
      organizationSaveStatus.textContent = 'Periode sudah tersimpan atau diubah. Salin drafmu sebelum memuat ulang halaman.';
      return;
    }
    if (!result.ok) throw new Error();
    organizationPeriods = organizationPeriods.filter(item => item.period !== period);
    organizationPeriods.push({ period, entries: result.entries, revision: result.revision });
    showOrganizationPeriods(period);
    organizationSaveStatus.textContent = 'Susunan formatur berhasil disimpan.';
  } catch {
    if (request === organizationLoad && token === browserSessionToken) {
      organizationSaveStatus.textContent = 'Susunan gagal disimpan. Periksa isian atau coba lagi.';
    }
  } finally {
    for (const control of controls) control.disabled = false;
    if (token !== browserSessionToken) loadOrganization();
  }
});

window.addEventListener('hashchange', loadOrganization);
window.addEventListener('ikpm-session-change', () => {
  ++organizationLoad;
  organizationPeriods = [];
  organizationPeriod.replaceChildren();
  organizationPicker.hidden = true;
  organizationAdmin.hidden = true;
  organizationAdmin.open = false;
  organizationRetry.hidden = true;
  organizationPanels.replaceChildren();
  organizationStatus.textContent = '';
  fillOrganizationEditor();
  loadOrganization();
});
loadOrganization();
