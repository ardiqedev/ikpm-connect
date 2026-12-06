function handleGatheringRequest_(spreadsheet, action, data) {
  const account = findAuthenticatedAccount_(spreadsheet, data?.token);
  if (!account) return { ok: false, error: 'SESSION_INVALID' };
  if (!hasAccountProfile_(spreadsheet, account)) return { ok: false, error: 'PROFILE_REQUIRED' };

  if (action === 'gathering.submit') return submitGathering_(spreadsheet, account, data);
  if (action === 'gathering.list') return listGatherings_(spreadsheet, account);
  if (action === 'gathering.attendance.get' || action === 'gathering.attendance.save') {
    return handleGatheringAttendance_(spreadsheet, account, data, action === 'gathering.attendance.save');
  }
  if (action === 'gathering.infaq.confirm') return changeGatheringInfaq_(spreadsheet, account, action, data);
  if (account.role !== 'ADMIN') return { ok: false, error: 'FORBIDDEN' };
  if (action === 'gathering.review') return listPendingGatherings_(spreadsheet);
  if (action === 'gathering.infaq.record' || action === 'gathering.infaq.handover') {
    return changeGatheringInfaq_(spreadsheet, account, action, data);
  }
  return decideGathering_(spreadsheet, account, data);
}
