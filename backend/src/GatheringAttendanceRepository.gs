const attendanceColumns_ = ['event_id', 'account_id', 'member_id', 'attendee_count', 'estimated_infaq',
  'created_at', 'updated_at'];

function attendanceTable_(spreadsheet, create) {
  let sheet = spreadsheet.getSheetByName('GATHERING_ATTENDANCE');
  if (!sheet && create) sheet = spreadsheet.insertSheet('GATHERING_ATTENDANCE');
  if (!sheet) return { sheet: null, rows: [] };

  const header = sheet.getRange(1, 1, 1, attendanceColumns_.length);
  if (!sheet.getLastRow() && create) header.setValues([attendanceColumns_]);
  if (!sheet.getLastRow()) return { sheet, rows: [] };
  if (header.getDisplayValues()[0].some((value, index) => value !== attendanceColumns_[index])) {
    throw new Error('Header GATHERING_ATTENDANCE tidak sesuai.');
  }
  const count = sheet.getLastRow() - 1;
  const rows = count ? sheet.getRange(2, 1, count, attendanceColumns_.length).getDisplayValues() : [];
  return { sheet, rows: rows.map((row, index) => ({
    rowNumber: index + 2,
    ...Object.fromEntries(attendanceColumns_.map((column, columnIndex) => [column, row[columnIndex]])),
  })) };
}

function writeGatheringAttendance_(table, existing, values) {
  const now = new Date().toISOString();
  const rowNumber = existing?.rowNumber ?? table.sheet.getLastRow() + 1;
  const row = table.sheet.getRange(rowNumber, 1, 1, attendanceColumns_.length);
  const record = { ...values, created_at: existing?.created_at ?? now, updated_at: now };
  row.setNumberFormat('@');
  row.setValues([attendanceColumns_.map(column => sheetLiteral_(record[column]))]);
  SpreadsheetApp.flush();
}
