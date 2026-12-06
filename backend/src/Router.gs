function handleSandboxRequest_(body) {
  if (body === '{"action":"ping"}') return { ok: true, message: 'IKPM_BROWSER_OK' };
  if (body === '{"action":"registration.regions"}') return registrationRegions_();
  if (typeof body !== 'string' || body.length > 140000) return { ok: false, error: 'INVALID_REQUEST' };

  try {
    const request = JSON.parse(body);
    if (body.length > 32000 && request?.action !== 'profile.photo.save') {
      return { ok: false, error: 'INVALID_REQUEST' };
    }
    if (request?.action === 'accounts.create') return createAccount_(request.data);
    if (['auth.login', 'auth.session', 'auth.logout', 'profile.get', 'profile.save',
      'members.list', 'members.photos', 'profile.photo.get', 'profile.photo.save', 'profile.photo.remove',
      'gathering.submit', 'gathering.list', 'gathering.review', 'gathering.decide',
      'gathering.attendance.get', 'gathering.attendance.save',
      'gathering.infaq.record', 'gathering.infaq.handover', 'gathering.infaq.confirm',
      'sandbox.member.preview'].includes(request?.action)) {
      return handleAuthRequest_(request.action, request.data);
    }
  } catch {
    return { ok: false, error: 'INVALID_REQUEST' };
  }
  return { ok: false, error: 'INVALID_REQUEST' };
}
