const sessionStorageKey = 'ikpm-connect.session:' + appConfig.apiUrl.trim();
const profileSessionStatus = document.querySelector('#session-status');
const profileLoginLink = document.querySelector('#profile-login');
const profileEditLink = document.querySelector('#profile-edit-link');
const accountLogout = document.querySelector('#account-logout');
const loginSessionNotice = document.querySelector('#login-session-notice');
const homeGreeting = document.querySelector('#home-greeting');
let browserSessionToken = '';
let browserSessionReady = false;
let browserSessionChecking = Boolean(readBrowserSession());
let browserSessionIsAdmin = false;
let browserSessionMustChangePassword = false;
const temporaryPasswordForm = document.querySelector('#temporary-password-form');
const temporaryNewPassword = document.querySelector('#temporary-password-new');
const temporaryConfirmPassword = document.querySelector('#temporary-password-confirm');
const temporaryPasswordStatus = temporaryPasswordForm.querySelector('.form-status');

function readBrowserSession() {
  try {
    return localStorage.getItem(sessionStorageKey) ?? '';
  } catch {
    return '';
  }
}

function persistBrowserSession(token) {
  try {
    if (token) localStorage.setItem(sessionStorageKey, token);
    else localStorage.removeItem(sessionStorageKey);
    return true;
  } catch {
    return false;
  }
}

function showHomeGreeting(displayName) {
  const name = typeof displayName === 'string' ? displayName.trim() : '';
  homeGreeting.textContent = name ? 'Assalamu’alaikum, ' + name + '!' : 'Assalamu’alaikum!';
}

function showBrowserSession(username, message, hasProfile = false, role = '', displayName = '', mustChangePassword = false) {
  browserSessionMustChangePassword = Boolean(username) && mustChangePassword === true;
  browserSessionReady = Boolean(username) && !browserSessionMustChangePassword;
  browserSessionIsAdmin = browserSessionReady && role === 'ADMIN';
  profileLoginLink.hidden = Boolean(username);
  profileEditLink.hidden = !username;
  if (!username) profileEditLink.querySelector('a').textContent = 'Isi atau edit profil';
  accountLogout.hidden = !username;
  profileSessionStatus.textContent = message || (username ? 'Masuk sebagai ' + username + '.' : 'Masuk untuk melihat akunmu.');
  showHomeGreeting(hasProfile ? displayName : '');
  setNavigationSession(browserSessionChecking ? null : Boolean(username), hasProfile, browserSessionIsAdmin,
    browserSessionMustChangePassword);
  temporaryPasswordForm.reset();
  temporaryConfirmPassword.setCustomValidity('');
  temporaryPasswordStatus.textContent = '';
  window.dispatchEvent(new Event('ikpm-session-change'));
}

function expireBrowserSession(token) {
  if (!token || token !== browserSessionToken) return;
  browserSessionToken = '';
  browserSessionChecking = false;
  if (readBrowserSession() === token) persistBrowserSession('');
  const message = 'Sesi berakhir. Silakan masuk lagi.';
  loginSessionNotice.textContent = message;
  loginSessionNotice.hidden = false;
  history.replaceState(history.state, '', '#masuk');
  showBrowserSession('', message);
  document.querySelector('#login-title').focus();
}

function openBrowserSession(result) {
  if (typeof result.token !== 'string' || !/^[a-f0-9]{64}$/.test(result.token) ||
      typeof result.username !== 'string' || !result.username) throw new Error('Invalid session response');

  browserSessionToken = result.token;
  browserSessionChecking = false;
  loginSessionNotice.hidden = true;
  const persisted = persistBrowserSession(browserSessionToken);
  showBrowserSession(result.username, persisted ? '' :
    'Masuk sebagai ' + result.username + '. Browser ini tidak mengizinkan penyimpanan sesi.',
    result.hasProfile === true, result.role, result.displayName, result.mustChangePassword);
}

function navigateAfterSignIn(result) {
  if (result.mustChangePassword === true) {
    location.hash = '#ganti-password';
    document.querySelector('#ganti-password h1').focus();
  } else {
    location.hash = result.hasProfile === true ? '#beranda' : '#profil';
  }
}

temporaryPasswordForm.addEventListener('input', () => temporaryConfirmPassword.setCustomValidity(''));
temporaryPasswordForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = temporaryPasswordForm.querySelector('button');
  if (!browserSessionMustChangePassword || button.disabled) return;
  temporaryConfirmPassword.setCustomValidity(temporaryNewPassword.value === temporaryConfirmPassword.value
    ? '' : 'Ulangi password baru yang sama.');
  if (!temporaryPasswordForm.reportValidity()) return;

  const token = browserSessionToken;
  button.disabled = true;
  temporaryPasswordStatus.textContent = 'Menyimpan password baru…';
  try {
    const result = await requestApi('auth.changeTemporaryPassword', { token, password: temporaryNewPassword.value });
    if (token !== browserSessionToken) return;
    if (!result.ok) {
      const messages = {
        INVALID_PASSWORD: 'Gunakan minimal 8 karakter dan maksimal 72 byte.',
        PASSWORD_UNCHANGED: 'Pilih password yang berbeda dari password sementara.',
        AUTH_BUSY: 'Server sedang sibuk. Coba lagi sebentar.',
      };
      temporaryPasswordStatus.textContent = messages[result.error] ??
        'Penyimpanan belum terkonfirmasi. Coba masuk dengan password baru jika sesi berakhir.';
      return;
    }
    openBrowserSession(result);
    navigateAfterSignIn(result);
  } catch {
    if (token === browserSessionToken) {
      temporaryPasswordStatus.textContent = 'Penyimpanan belum terkonfirmasi. Coba masuk dengan password baru jika sesi berakhir.';
    }
  } finally {
    button.disabled = false;
  }
});

async function restoreBrowserSession() {
  const token = readBrowserSession();
  browserSessionToken = token;
  browserSessionChecking = Boolean(token);
  if (!token) {
    showBrowserSession('');
    return;
  }
  showBrowserSession('', 'Memeriksa sesi…');
  profileLoginLink.hidden = true;
  try {
    const result = await requestApi('auth.session', { token });
    if (browserSessionToken !== token) return;
    browserSessionChecking = false;
    if (result.ok && typeof result.username === 'string') {
      showBrowserSession(result.username, '', result.hasProfile === true, result.role, result.displayName,
        result.mustChangePassword);
    } else {
      showBrowserSession('', 'Sesi belum bisa diperiksa. Muat ulang saat koneksi tersedia.');
    }
  } catch {
    if (browserSessionToken === token) {
      browserSessionChecking = false;
      showBrowserSession('', 'Sesi belum bisa diperiksa. Muat ulang saat koneksi tersedia.');
    }
  }
}

accountLogout.addEventListener('click', async () => {
  const token = browserSessionToken;
  if (!token) return;
  accountLogout.disabled = true;
  try {
    const result = await requestApi('auth.logout', { token });
    if (browserSessionToken !== token) return;
    if (!result.ok && result.error !== 'SESSION_INVALID') throw new Error('Logout unavailable');
    browserSessionToken = '';
    persistBrowserSession('');
    showBrowserSession('', 'Kamu sudah keluar.');
    location.hash = '#masuk';
  } catch {
    if (browserSessionToken === token) {
      profileSessionStatus.textContent = 'Belum bisa keluar. Periksa koneksi lalu coba lagi.';
      if (browserSessionMustChangePassword) {
        temporaryPasswordStatus.textContent = 'Belum bisa keluar. Periksa koneksi lalu coba lagi.';
      } else {
        location.hash = '#profil';
      }
    }
  } finally {
    accountLogout.disabled = false;
  }
});

window.addEventListener('storage', event => {
  if (event.key === sessionStorageKey || event.key === null) restoreBrowserSession();
});
restoreBrowserSession();
