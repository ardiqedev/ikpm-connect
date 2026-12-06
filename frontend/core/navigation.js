const views = [...document.querySelectorAll('.view')];
const menu = document.querySelector('.navigation');
const content = document.querySelector('.layout > div');
const navigationLinks = document.querySelectorAll('.navigation a, .bottom-navigation a');
const memberRoutes = new Set(['menu', 'struktur', 'anggota', 'silaturahmi', 'potensi']);
const profileAccessNotice = document.querySelector('#profile-access-notice');
const startupSessionStatus = document.querySelector('#startup-session-status');
let memberFeaturesAvailable = null;
let navigationSignedIn = null;

function setNavigationSession(signedIn, hasProfile) {
  navigationSignedIn = signedIn;
  setMemberFeatureAccess(signedIn === null ? null : hasProfile);
}

function setMemberFeatureAccess(allowed) {
  memberFeaturesAvailable = allowed;
  if (allowed) profileAccessNotice.hidden = true;
  showView();
}

function showView() {
  let requestedId = location.hash.slice(1);
  if (memberRoutes.has(requestedId) && memberFeaturesAvailable !== true) {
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
  const menuOpen = requestedId === 'menu';

  startupSessionStatus.hidden = !startupPending;
  document.body.classList.toggle('login-page', activeView?.id === 'masuk');
  document.body.classList.toggle('home-page', !menuOpen && activeView?.id === 'beranda');
  document.body.classList.toggle('member-feature-page',
    !menuOpen && ['anggota', 'silaturahmi'].includes(activeView?.id));
  menu.classList.toggle('navigation-open', menuOpen);
  content.hidden = menuOpen;

  for (const view of views) {
    view.hidden = view !== activeView;
  }

  for (const link of navigationLinks) {
    const inMemberMenu = link.hash === '#menu' && memberRoutes.has(activeView?.id);
    if (inMemberMenu || link.hash === (menuOpen ? '#menu' : '#' + activeView?.id)) {
      link.setAttribute('aria-current', 'page');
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

