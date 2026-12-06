function sandboxMemberPreview_() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty('SANDBOX_SPREADSHEET_ID');
  if (!spreadsheetId) return { ok: false, error: 'SANDBOX_NOT_CONFIGURED' };

  try {
    return buildSandboxMemberResponse_(spreadsheetId);
  } catch {
    return { ok: false, error: 'SANDBOX_FIXTURE_UNAVAILABLE' };
  }
}

function registrationSpreadsheetId_() {
  const properties = PropertiesService.getScriptProperties();
  return properties.getProperty('REGISTRATION_SPREADSHEET_ID') ||
    properties.getProperty('SANDBOX_SPREADSHEET_ID');
}

function registrationRegions_() {
  const spreadsheetId = registrationSpreadsheetId_();
  if (!spreadsheetId) return { ok: false, error: 'REGISTRATION_NOT_CONFIGURED' };
  try {
    return { ok: true, regions: listRegistrationRegions_(openSandboxSpreadsheet_(spreadsheetId)) };
  } catch {
    return { ok: false, error: 'REGIONS_UNAVAILABLE' };
  }
}

