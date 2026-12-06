function createAccount_(data) {
  const spreadsheetId = registrationSpreadsheetId_();
  if (!spreadsheetId) return { ok: false, error: 'ACCOUNTS_NOT_CONFIGURED' };
  try {
    return createAccountRecord_(SpreadsheetApp.openById(spreadsheetId), data);
  } catch {
    return { ok: false, error: 'ACCOUNT_SAVE_FAILED' };
  }
}
