const dashboardHome = document.querySelector('#beranda');
const dashboardSummaryCard = document.querySelector('#dashboard-summary');
const dashboardSummaryStatus = document.querySelector('#dashboard-summary-status');
const dashboardSummaryRetry = document.querySelector('#dashboard-summary-retry');
const dashboardSummaryData = document.querySelector('#dashboard-summary-data');
const dashboardDistrictChart = document.querySelector('#dashboard-district-chart');
const dashboardDistrictEmpty = document.querySelector('#dashboard-district-empty');
const dashboardDistrictToggle = document.querySelector('#dashboard-district-toggle');
const dashboardNumber = new Intl.NumberFormat('id-ID');
let dashboardDistricts = [];
let dashboardShowAll = false;
let dashboardSummaryVersion = 0;

function renderDashboardDistricts() {
  const topDistricts = dashboardDistricts.filter(district => district.members > 0).slice(0, 5);
  const visibleDistricts = dashboardShowAll ? dashboardDistricts : topDistricts;
  const maximum = dashboardDistricts[0]?.members || 1;
  dashboardDistrictChart.replaceChildren(...visibleDistricts.map(district => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = district.name;
    const track = document.createElement('span');
    track.className = 'dashboard-chart-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'dashboard-chart-fill';
    fill.style.width = (district.members / maximum * 100) + '%';
    track.append(fill);
    const count = document.createElement('span');
    count.className = 'dashboard-chart-count';
    count.textContent = dashboardNumber.format(district.members);
    row.append(name, track, count);
    return row;
  }));
  dashboardDistrictEmpty.hidden = Boolean(visibleDistricts.length);
  dashboardDistrictToggle.hidden = topDistricts.length === dashboardDistricts.length;
  dashboardDistrictToggle.textContent = dashboardShowAll ? 'Tampilkan lebih sedikit' : 'Lihat semua kecamatan';
  dashboardDistrictToggle.setAttribute('aria-expanded', String(dashboardShowAll));
}

async function loadDashboardSummary() {
  const token = browserSessionToken;
  if (dashboardHome.hidden || memberFeaturesAvailable !== true || !token) return;
  const version = ++dashboardSummaryVersion;
  dashboardSummaryCard.hidden = false;
  dashboardSummaryData.hidden = true;
  dashboardSummaryRetry.hidden = true;
  dashboardSummaryStatus.textContent = 'Memuat ringkasan…';
  try {
    const result = await requestApi('dashboard.summary', { token });
    if (version !== dashboardSummaryVersion || token !== browserSessionToken) return;
    if (!result.ok || !Array.isArray(result.summary?.districts)) throw new Error('Invalid dashboard response');
    const { members, representedDistricts, genderCounts, districts } = result.summary;
    document.querySelector('#dashboard-member-count').textContent = dashboardNumber.format(members);
    document.querySelector('#dashboard-district-count').textContent = dashboardNumber.format(representedDistricts);
    document.querySelector('#dashboard-male-count').textContent = Number.isSafeInteger(genderCounts?.male) ?
      dashboardNumber.format(genderCounts.male) : '—';
    document.querySelector('#dashboard-female-count').textContent = Number.isSafeInteger(genderCounts?.female) ?
      dashboardNumber.format(genderCounts.female) : '—';
    dashboardDistricts = districts;
    renderDashboardDistricts();
    dashboardSummaryData.hidden = false;
    dashboardSummaryStatus.textContent = '';
  } catch {
    if (version !== dashboardSummaryVersion || token !== browserSessionToken) return;
    dashboardSummaryStatus.textContent = 'Ringkasan belum bisa dimuat.';
    dashboardSummaryRetry.hidden = false;
  }
}

dashboardDistrictToggle.addEventListener('click', () => {
  dashboardShowAll = !dashboardShowAll;
  renderDashboardDistricts();
});
dashboardSummaryRetry.addEventListener('click', loadDashboardSummary);
window.addEventListener('hashchange', loadDashboardSummary);
window.addEventListener('ikpm-session-change', () => {
  ++dashboardSummaryVersion;
  dashboardSummaryCard.hidden = true;
  dashboardSummaryData.hidden = true;
  dashboardDistricts = [];
  dashboardShowAll = false;
  dashboardDistrictChart.replaceChildren();
  loadDashboardSummary();
});
loadDashboardSummary();
