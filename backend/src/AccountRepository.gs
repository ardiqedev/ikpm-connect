function getAccountsSheet_(spreadsheet) {
  let sheet = spreadsheet.getSheetByName('ACCOUNTS');
  if (!sheet) sheet = spreadsheet.insertSheet('ACCOUNTS');

  const columns = ['account_id', 'member_id', 'username', 'password_hash', 'role',
    'status', 'created_at', 'updated_at'];
  const width = sheet.getLastColumn();
  if (!width) {
    sheet.getRange(1, 1, 1, columns.length).setValues([columns]);
    return { sheet, columns };
  }

  const [headers] = sheet.getRange(1, 1, 1, width).getDisplayValues();
  const existingColumns = columns.filter(column => column !== 'account_id');
  if (existingColumns.some(column => headers.filter(header => header === column).length !== 1) ||
      headers.filter(header => header === 'account_id').length > 1) {
    throw new Error('Header ACCOUNTS tidak sesuai.');
  }
  if (!headers.includes('account_id')) {
    if (width === sheet.getMaxColumns()) sheet.insertColumnsAfter(width, 1);
    sheet.getRange(1, width + 1).setValue('account_id');
    headers.push('account_id');
  }
  return { sheet, columns: headers };
}

function accountUsernameExists_(table, username) {
  const { sheet, columns } = table;
  const count = sheet.getLastRow() - 1;
  if (!count) return false;

  const usernameColumn = columns.indexOf('username') + 1;
  return sheet.getRange(2, usernameColumn, count, 1).getDisplayValues()
    .some(([value]) => value.trim().toLowerCase() === username);
}

function findSessionAccount_(spreadsheet, field, value) {
  const sheet = spreadsheet.getSheetByName('ACCOUNTS');
  if (!sheet) return null;
  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const index = headers.indexOf(field);
  if (index < 0) return null;
  const matching = rows.filter(row => row[index] === value);
  if (matching.length !== 1) return null;
  return Object.fromEntries(headers.map((header, column) => [header, matching[0][column]]));
}

function appendAccount_(table, account) {
  const { sheet, columns } = table;
  const row = columns.map(column => Object.prototype.hasOwnProperty.call(account, column) ? account[column] : '');
  const range = sheet.getRange(sheet.getLastRow() + 1, 1, 1, columns.length);
  range.setNumberFormat('@');
  range.setValues([row]);
  SpreadsheetApp.flush();
}
function linkAccountProfile_(spreadsheet, accountId, memberId) {
  const { sheet, columns } = getAccountsSheet_(spreadsheet);
  const idColumn = columns.indexOf('account_id');
  const memberColumn = columns.indexOf('member_id');
  const [, ...rows] = sheet.getDataRange().getDisplayValues();
  const index = rows.findIndex(row => row[idColumn] === accountId);
  if (index < 0 || (rows[index][memberColumn] && rows[index][memberColumn] !== memberId) ||
      rows.some((row, rowIndex) => rowIndex !== index && row[memberColumn] === memberId)) {
    throw new Error('Tautan akun dan profil tidak sesuai.');
  }
  sheet.getRange(index + 2, memberColumn + 1).setValue(memberId);
  SpreadsheetApp.flush();
}
