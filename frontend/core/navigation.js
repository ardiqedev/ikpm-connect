const views = [...document.querySelectorAll('.view')];
const navigationLinks = document.querySelectorAll('.navigation a, .bottom-navigation a');
const adminMemberRoutes = new Set(['kelola-anggota', 'detail-anggota-admin']);
const homeFeatureRoutes = new Set(['struktur', 'anggota', 'silaturahmi', 'potensi']);
const adminMemberLink = document.querySelector('#admin-member-link');
const mobileAdminLink = document.querySelector('#mobile-admin-link');
const profileAccessNotice = document.querySelector('#profile-access-notice');
const startupSessionStatus = document.querySelector('#startup-session-status');
let memberFeaturesAvailable = null;
let navigationSignedIn = null;
let navigationIsAdmin = false;

function setNavigationSession(signedIn, hasProfile, isAdmin) {
  navigationSignedIn = signedIn;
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
  let requestedId = location.hash.slice(1);
  const adminAccess = navigationIsAdmin && memberFeaturesAvailable === true;
  adminMemberLink.hidden = !adminAccess;
  mobileAdminLink.hidden = !adminAccess;
  if (requestedId === 'menu') {
    requestedId = navigationSignedIn === true ? 'beranda' : '';
    if (navigationSignedIn !== null) history.replaceState(history.state, '', requestedId ? '#beranda' : '#masuk');
  }
  if (adminMemberRoutes.has(requestedId) && !adminAccess) {
    requestedId = navigationSignedIn === true ? 'profil' : '';
    if (navigationSignedIn !== null) history.replaceState(history.state, '', requestedId ? '#profil' : '#masuk');
  }
  if (homeFeatureRoutes.has(requestedId) && memberFeaturesAvailable !== true) {
    requestedId = 'profil';
    if (memberFeaturesAvailable === false) {
      profileAccessNotice.hidden = false;
      history.replaceState(history.state, '', '#profil');
    }
  }
  const startupPending = !requestedId && navigationSignedIn === null;
  const defaultId = navigationSignedIn ? 'beranda' : 'masuk';
  const activeView = startupPending ? null :
    views.find(view => view.id === requestedId) ?? views.find(view => view.id === defaultId);
  const activeId = activeView?.id;

  startupSessionStatus.hidden = !startupPending;
  document.body.classList.toggle('login-page', activeId === 'masuk');
  document.body.classList.toggle('home-page', activeId === 'beranda');
  document.body.classList.toggle('member-feature-page',
    homeFeatureRoutes.has(activeId) || adminMemberRoutes.has(activeId));

  for (const view of views) {
    view.hidden = view !== activeView;
  }

  for (const link of navigationLinks) {
    const inAdmin = link.hash === '#kelola-anggota' && adminMemberRoutes.has(activeId);
    const inHome = link.hash === '#beranda' && link.closest('.bottom-navigation') && homeFeatureRoutes.has(activeId);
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

