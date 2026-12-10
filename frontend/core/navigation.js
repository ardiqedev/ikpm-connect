const views = [...document.querySelectorAll('.view')];
const navigationLinks = document.querySelectorAll('.navigation a, .bottom-navigation a');
const adminMemberRoutes = new Set(['kelola-anggota', 'detail-anggota-admin']);
const homeFeatureRoutes = new Set(['struktur', 'anggota', 'silaturahmi', 'potensi', 'program-kerja', 'notulen-rapat']);
const publicRoutes = new Set(['masuk', 'buat-akun']);
const adminMemberLink = document.querySelector('#admin-member-link');
const mobileAdminLink = document.querySelector('#mobile-admin-link');
const mobileNotesLink = document.querySelector('#mobile-notes-link');
const profileAccessNotice = document.querySelector('#profile-access-notice');
const startupSessionStatus = document.querySelector('#startup-session-status');
let memberFeaturesAvailable = null;
let navigationSignedIn = null;
let navigationIsAdmin = false;
let navigationMustChangePassword = false;

function setNavigationSession(signedIn, hasProfile, isAdmin, mustChangePassword) {
  navigationSignedIn = signedIn;
  navigationMustChangePassword = signedIn === true && mustChangePassword === true;
  if (signedIn === false) profileAccessNotice.hidden = true;
  navigationIsAdmin = signedIn === true && isAdmin === true;
  setMemberFeatureAccess(signedIn === null ? null : hasProfile);
}

function setMemberFeatureAccess(allowed) {
  memberFeaturesAvailable = allowed;
  if (allowed) profileAccessNotice.hidden = true;
  showView();
}

function showView() {
  const currentId = location.hash.slice(1);
  let requestedId = currentId;
  const startupPending = navigationSignedIn === null;
  const signedIn = navigationSignedIn === true;
  const defaultId = signedIn ? (memberFeaturesAvailable === true ? 'beranda' : 'profil') : 'masuk';
  const adminAccess = navigationIsAdmin && memberFeaturesAvailable === true;
  adminMemberLink.hidden = !adminAccess;
  mobileAdminLink.hidden = !adminAccess;
  mobileNotesLink.hidden = memberFeaturesAvailable !== true;
  if (!startupPending) {
    if (navigationMustChangePassword) {
      requestedId = 'ganti-password';
    } else if (!signedIn && !publicRoutes.has(requestedId)) {
      requestedId = 'masuk';
    } else if (!requestedId || requestedId === 'menu' || requestedId === 'ganti-password' ||
      (signedIn && requestedId === 'masuk')) {
      requestedId = defaultId;
    } else if (memberFeaturesAvailable !== true &&
      (requestedId === 'beranda' || homeFeatureRoutes.has(requestedId) || adminMemberRoutes.has(requestedId))) {
      requestedId = 'profil';
      profileAccessNotice.hidden = false;
    } else if (adminMemberRoutes.has(requestedId) && !adminAccess) {
      requestedId = 'profil';
    }
    if (requestedId !== currentId) history.replaceState(history.state, '', '#' + requestedId);
  }
  const activeView = startupPending ? null :
    views.find(view => view.id === requestedId) ?? views.find(view => view.id === defaultId);
  const activeId = activeView?.id;

  startupSessionStatus.hidden = !startupPending;
  document.body.classList.toggle('session-pending', startupPending);
  document.body.classList.toggle('login-page', activeId === 'masuk');
  document.body.classList.toggle('password-reset-page', activeId === 'ganti-password');
  document.body.classList.toggle('home-page', activeId === 'beranda');
  document.body.classList.toggle('member-feature-page',
    homeFeatureRoutes.has(activeId) || adminMemberRoutes.has(activeId));

  for (const view of views) {
    view.hidden = view !== activeView;
  }

  for (const link of navigationLinks) {
    const inAdmin = link.hash === '#kelola-anggota' && adminMemberRoutes.has(activeId);
    const inHome = link.hash === '#beranda' && link.closest('.bottom-navigation') &&
      homeFeatureRoutes.has(activeId) && !['program-kerja', 'notulen-rapat'].includes(activeId);
    if (link.hash === '#' + activeId) {
      link.setAttribute('aria-current', 'page');
    } else if (inAdmin || inHome) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

window.addEventListener('hashchange', () => {
  showView();
  const accountView = document.querySelector('.account-page:not([hidden])');
  if (accountView) {
    accountView.scrollIntoView({ block: 'start' });
    accountView.querySelector('h1').focus({ preventScroll: true });
  }
});
showView();

