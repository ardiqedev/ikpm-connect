const activityList = document.querySelector('#registration-activities');
const activityTemplate = document.querySelector('#registration-activity-template');
const addActivity = document.querySelector('#add-registration-activity');
// Daftar awal untuk form pratinjau. Kode tetap stabil saat label diperbarui.
const previewProfessionCategories = [
  ['pendidikan', 'Pendidikan'],
  ['keagamaan', 'Keagamaan'],
  ['teknologi', 'Teknologi'],
  ['kesehatan', 'Kesehatan'],
  ['perdagangan', 'Perdagangan'],
  ['pertanian', 'Pertanian, Peternakan, dan Perikanan'],
  ['pemerintahan', 'Pemerintahan dan Layanan Publik'],
  ['keuangan', 'Keuangan dan Administrasi'],
  ['industri', 'Industri dan Teknik'],
  ['kreatif', 'Kreatif dan Media'],
  ['jasa', 'Jasa dan Pariwisata'],
  ['lainnya', 'Lainnya'],
];

function appendRegistrationActivity() {
  const activity = activityTemplate.content.firstElementChild.cloneNode(true);
  const category = activity.querySelector('[data-profession-category]');
  const customField = activity.querySelector('[data-custom-profession]');
  const customInput = customField.querySelector('input');

  category.append(...previewProfessionCategories.map(([code, label]) => new Option(label, code)));

  category.addEventListener('change', () => {
    customField.hidden = customInput.disabled = category.value !== 'lainnya';
  });

  activity.querySelector('.remove-activity').addEventListener('click', () => {
    activity.remove();
    addActivity.focus();
  });
  activityList.append(activity);
  return activity;
}

appendRegistrationActivity();
addActivity.addEventListener('click', () => {
  appendRegistrationActivity().querySelector('[data-profession-category]').focus();
});
