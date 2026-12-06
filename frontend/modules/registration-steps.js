const registrationForm = document.querySelector('#registration-preview');
const registrationSteps = [...registrationForm.querySelectorAll(':scope > fieldset')];
const registrationStepLabel = document.querySelector('#registration-step-label');
const registrationProgress = document.querySelector('#registration-progress');
const registrationBack = document.querySelector('#registration-back');
const registrationNext = document.querySelector('#registration-next');
const registrationWhatsApp = document.querySelector('#registration-whatsapp');
let registrationStep = 0;

function showRegistrationStep(focusHeading = false) {
  const step = registrationSteps[registrationStep];
  const heading = step.querySelector('legend');
  const isLastStep = registrationStep === registrationSteps.length - 1;

  for (const fieldset of registrationSteps) {
    fieldset.hidden = fieldset.disabled = fieldset !== step;
  }
  registrationStepLabel.textContent =
    'Langkah ' + (registrationStep + 1) + ' dari ' + registrationSteps.length + ' · ' + heading.textContent;
  registrationProgress.max = registrationSteps.length;
  registrationProgress.value = registrationStep + 1;
  registrationBack.hidden = registrationStep === 0;
  registrationNext.textContent = isLastStep ? 'Simpan profil' : 'Berikutnya';

  if (focusHeading) {
    registrationForm.querySelector('.form-status').textContent = '';
    registrationForm.scrollIntoView({ block: 'start' });
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

registrationForm.addEventListener('submit', event => {
  if (registrationStep === registrationSteps.length - 1) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  if (!registrationWhatsApp.matches(':disabled')) validateRegistrationWhatsApp(registrationWhatsApp);
  if (!registrationForm.reportValidity()) return;

  registrationStep += 1;
  showRegistrationStep(true);
}, true);

registrationBack.addEventListener('click', () => {
  registrationStep -= 1;
  showRegistrationStep(true);
});

showRegistrationStep();
registrationNext.disabled = false;
