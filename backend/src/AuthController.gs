function handleAuthRequest_(action, data) {
  const spreadsheetId = registrationSpreadsheetId_();
  if (!spreadsheetId) return { ok: false, error: 'AUTH_NOT_CONFIGURED' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, error: 'AUTH_BUSY' };
  try {
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    if (action === 'auth.login') return signInAccount_(spreadsheet, data);
    if (action.startsWith('gathering.')) {
      return handleGatheringRequest_(spreadsheet, action, data);
    }
    if (action === 'members.list' || action === 'members.photos' || action === 'sandbox.member.preview') {
      const account = findAuthenticatedAccount_(spreadsheet, data?.token);
      if (!account) return { ok: false, error: 'SESSION_INVALID' };
      if (!hasAccountProfile_(spreadsheet, account)) return { ok: false, error: 'PROFILE_REQUIRED' };
      if (action === 'members.photos') return readDirectoryPhotos_(spreadsheet, data?.memberIds);
      return action === 'members.list'
        ? { ok: true, members: listMemberDirectory_(spreadsheet) }
        : sandboxMemberPreview_();
    }
    if (action.startsWith('profile.photo.')) {
      const account = findAuthenticatedAccount_(spreadsheet, data?.token);
      if (!account) return { ok: false, error: 'SESSION_INVALID' };
      if (!hasAccountProfile_(spreadsheet, account)) return { ok: false, error: 'PROFILE_REQUIRED' };
      if (action === 'profile.photo.get') {
        return { ok: true, photo: readOwnPhoto_(spreadsheet, account.member_id) };
      }
      return writeOwnPhoto_(spreadsheet, account.member_id,
        action === 'profile.photo.remove' ? null : data?.photo);
    }
    if (action === 'profile.get' || action === 'profile.save') {
      const account = findAuthenticatedAccount_(spreadsheet, data?.token);
      if (!account) return { ok: false, error: 'SESSION_INVALID' };
      return action === 'profile.get'
        ? readOwnProfile_(spreadsheet, account)
        : saveRegistrationProfile_(spreadsheet, data, account);
    }
    return checkAccountSession_(spreadsheet, data?.token, action === 'auth.logout');
  } catch {
    return { ok: false, error: 'AUTH_UNAVAILABLE' };
  } finally {
    lock.releaseLock();
  }
}
