const signupSuccess = document.querySelector('#signup-success');
const signupSuccessUsername = document.querySelector('#signup-success-username');

document.querySelector('#signup-success-login').addEventListener('click', () => {
  document.querySelector('#login-username').value = signupSuccessUsername.textContent;
  document.querySelector('#login-password').value = '';
  signupSuccess.close();
  location.hash = '#masuk';
});

function validateRegistrationWhatsApp(input) {
  const phone = input.value.replaceAll(' ', '');
  input.setCustomValidity(/^\+?[0-9]{8,15}$/.test(phone) ? '' : 'Masukkan nomor WhatsApp dengan 8–15 digit.');
}

for (const form of document.querySelectorAll('.account-form')) {
  if (form.id === 'temporary-password-form') continue;
  const status = form.querySelector('.form-status');
  const registration = form.id === 'registration-preview';
  const signup = form.id === 'account-signup-preview';
  const username = form.querySelector('#signup-username');
  const passwords = form.querySelectorAll('input[type="password"]');
  const passwordToggle = form.querySelector('[data-password-toggle]');
  const whatsapp = form.querySelector('#registration-whatsapp');
  const submit = form.querySelector('[type="submit"]');
  const back = form.querySelector('#registration-back');
  let saving = false;
  let saved = false;

  function setPasswordVisible(visible) {
    if (!passwordToggle) return;
    passwords[0].type = visible ? 'text' : 'password';
    passwordToggle.setAttribute('aria-label', visible ? 'Sembunyikan password' : 'Tampilkan password');
    passwordToggle.querySelector('use').setAttribute('href',
      './assets/icons/lucide.svg#' + (visible ? 'eye-off' : 'eye'));
  }

  if (passwordToggle) {
    passwordToggle.addEventListener('click', () => setPasswordVisible(passwords[0].type === 'password'));
    window.addEventListener('hashchange', () => setPasswordVisible(false));
  }

  form.addEventListener('input', event => {
    if (event.target === whatsapp) whatsapp.setCustomValidity('');
    if (signup && [...passwords].includes(event.target)) passwords[1].setCustomValidity('');
    if (saving || saved) return;
    form.classList.remove('preview-checked');
    status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || saved) return;
    if (signup) {
      passwords[1].setCustomValidity(passwords[0].value === passwords[1].value ? '' : 'Ulangi password yang sama.');
      if (!form.reportValidity()) return;

      saving = true;
      submit.disabled = true;
      submit.textContent = 'Membuat akun…';
      status.textContent = 'Menyimpan akun…';
      try {
        const result = await requestApi('accounts.create', { username: username.value, password: passwords[0].value });
        if (!result.ok) {
          const messages = {
            INVALID_USERNAME: 'Username harus 3–32 karakter dan diawali huruf atau angka.',
            INVALID_PASSWORD: 'Gunakan minimal 8 karakter dan maksimal 72 byte untuk password.',
            USERNAME_TAKEN: 'Username sudah dipakai. Pilih username lain.',
            ACCOUNT_BUSY: 'Server sedang sibuk. Tunggu sebentar, lalu coba lagi.',
            ACCOUNTS_NOT_CONFIGURED: 'Spreadsheet untuk akun belum dikonfigurasi.',
            INVALID_REQUEST: 'Perbarui deployment Apps Script ke versi terbaru.',
          };
          status.textContent = messages[result.error] ?? 'Akun belum berhasil dibuat.';
          return;
        }
        saved = true;
        for (const password of passwords) password.value = '';
        username.value = result.username;
        form.classList.add('preview-checked');
        status.textContent = 'Akun berhasil dibuat.';
        if (!form.closest('.view').hidden && typeof signupSuccess.showModal === 'function' && !signupSuccess.open) {
          signupSuccessUsername.textContent = result.username;
          signupSuccess.showModal();
        }
      } catch {
        status.textContent = 'Pembuatan akun belum terkonfirmasi. Periksa koneksi dan coba lagi.';
      } finally {
        saving = false;
        submit.disabled = saved;
        submit.textContent = saved ? 'Akun tersimpan' : 'Buat akun';
      }
      return;
    }
    if (!registration) {
      saving = true;
      setPasswordVisible(false);
      submit.disabled = true;
      status.textContent = 'Memeriksa akun…';
      try {
        const result = await requestApi('auth.login', {
          username: form.querySelector('#login-username').value,
          password: passwords[0].value,
        });
        if (!result.ok) {
          const messages = {
            INVALID_CREDENTIALS: 'Username atau password salah.',
            LOGIN_LIMIT: 'Terlalu banyak percobaan. Tunggu sebelum mencoba lagi.',
            AUTH_BUSY: 'Server sedang sibuk. Coba lagi sebentar.',
            INVALID_REQUEST: 'Perbarui deployment Apps Script ke versi terbaru.',
          };
          status.textContent = messages[result.error] ?? 'Belum bisa masuk. Periksa koneksi dan coba lagi.';
          return;
        }
        passwords[0].value = '';
        openBrowserSession(result);
        status.textContent = '';
        navigateAfterSignIn(result);
      } catch {
        status.textContent = 'Belum bisa masuk. Periksa koneksi dan coba lagi.';
      } finally {
        saving = false;
        submit.disabled = false;
      }
      return;
    }

    if (!browserSessionReady || !browserSessionToken) {
      location.hash = '#profil';
      return;
    }
    const token = browserSessionToken;
    saving = true;
    submit.disabled = back.disabled = true;
    submit.textContent = 'Menyimpan…';
    status.textContent = 'Menyimpan profil…';
    try {
      const profile = Object.fromEntries([...form.querySelectorAll('[data-profile]')]
        .map(input => [input.dataset.profile, input.value.trim()]));
      const activities = [...form.querySelectorAll('.activity-fields')].map(activity =>
        Object.fromEntries([...activity.querySelectorAll('[data-activity]')]
          .filter(input => input.dataset.activity !== 'profession_other' || !input.disabled)
          .map(input => [input.dataset.activity, input.value.trim()])));
      const visibility = {
        photo: form.querySelector('#show-directory-photo').checked,
        profession: form.querySelector('#show-directory-profession').checked,
        potential: form.querySelector('#show-member-potential').checked,
      };
      const result = await requestApi('profile.save', { token, profile, activities, visibility });
      if (token !== browserSessionToken) return;
      if (!result.ok || !result.memberId) {
        const messages = {
          INVALID_REQUEST: 'Perbarui deployment Apps Script ke versi terbaru.',
          INVALID_PROFILE: 'Periksa kembali data profil dan aktivitas.',
          INVALID_REGION: 'Pilihan wilayah sudah tidak berlaku. Periksa kembali domisili.',
          REGISTRATION_NOT_CONFIGURED: 'Spreadsheet untuk registrasi belum dikonfigurasi.',
          PROFILE_SAVE_FAILED: 'Penyimpanan belum terverifikasi. Coba lagi dengan isian yang sama.',
          SESSION_INVALID: 'Sesi berakhir. Silakan masuk kembali.',
        };
        status.textContent = messages[result.error] ?? 'Penyimpanan profil belum terkonfirmasi.';
        return;
      }

      status.textContent = 'Profil berhasil disimpan.';
      showHomeGreeting(profile.nickname?.trim() || profile.full_name);
      setMemberFeatureAccess(true);
      document.querySelector('#profile-form-heading').textContent = 'Edit Profil';
      document.querySelector('#profile-edit-link a').textContent = 'Edit Profil';
      if (!await saveRegistrationPhoto(token)) {
        if (token === browserSessionToken) status.textContent = 'Profil tersimpan, tetapi foto belum berhasil diperbarui. Coba simpan lagi.';
        return;
      }
      if (token === browserSessionToken) {
        status.classList.add('save-toast');
        setTimeout(() => status.classList.remove('save-toast'), 5000);
      }
    } catch {
      status.textContent = 'Penyimpanan belum terkonfirmasi. Periksa koneksi, lalu coba lagi dengan isian yang sama.';
    } finally {
      saving = false;
      submit.disabled = back.disabled = false;
      submit.textContent = 'Simpan profil';
    }
  });

  form.addEventListener('invalid', () => {
    if (saving || saved) return;
    form.classList.remove('preview-checked');
    status.textContent = '';
  }, true);

  for (const fieldset of form.querySelectorAll('fieldset')) fieldset.disabled = false;
}
