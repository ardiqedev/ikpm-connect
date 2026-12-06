const sessionColumns_ = ['session_digest', 'account_id', 'expires_at'];

function getSessionSheet_(spreadsheet, create) {
  let sheet = spreadsheet.getSheetByName('SESSIONS');
  if (!sheet && create) sheet = spreadsheet.insertSheet('SESSIONS');
  if (!sheet) return null;

  const header = sheet.getRange(1, 1, 1, sessionColumns_.length);
  if (!sheet.getLastRow() && create) header.setValues([sessionColumns_]);
  if (header.getDisplayValues()[0].some((value, index) => value !== sessionColumns_[index])) {
    throw new Error('Header SESSIONS tidak sesuai.');
  }
  return sheet;
}

function insertAccountSession_(spreadsheet, digest, accountId, expiresAt) {
  const sheet = getSessionSheet_(spreadsheet, true);
  const row = sheet.getRange(sheet.getLastRow() + 1, 1, 1, sessionColumns_.length);
  row.setNumberFormat('@');
  row.setValues([[digest, accountId, expiresAt]]);
  SpreadsheetApp.flush();
}

function findAccountSession_(spreadsheet, digest) {
  const sheet = getSessionSheet_(spreadsheet, false);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sessionColumns_.length).getDisplayValues();
  const index = rows.findIndex(values => values[0] === digest);
  if (index < 0) return null;
  return { sheet, row: index + 2, accountId: rows[index][1], expiresAt: rows[index][2] };
}
