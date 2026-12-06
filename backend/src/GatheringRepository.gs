const gatheringColumns_ = ['request_id', 'member_id', 'host_name', 'month', 'address', 'maps_url', 'notes',
  'status', 'created_at', 'decided_at', 'decided_by'];

function gatheringTable_(spreadsheet, create = false) {
  let sheet = spreadsheet.getSheetByName('MONTHLY_GATHERINGS');
  if (!sheet && create) sheet = spreadsheet.insertSheet('MONTHLY_GATHERINGS');
  if (!sheet) return { sheet: null, rows: [] };

  const header = sheet.getRange(1, 1, 1, gatheringColumns_.length);
  if (!sheet.getLastRow() && create) header.setValues([gatheringColumns_]);
  if (!sheet.getLastRow()) return { sheet, rows: [] };
  if (header.getDisplayValues()[0].some((value, index) => value !== gatheringColumns_[index])) {
    throw new Error('Header MONTHLY_GATHERINGS tidak sesuai.');
  }
  const count = sheet.getLastRow() - 1;
  const rows = count ? sheet.getRange(2, 1, count, gatheringColumns_.length).getDisplayValues() : [];
  return { sheet, rows: rows.map((row, index) => ({
    rowNumber: index + 2,
    ...Object.fromEntries(gatheringColumns_.map((column, columnIndex) => [column, row[columnIndex]])),
  })) };
}

function appendGathering_(table, record) {
  const row = table.sheet.getRange(table.sheet.getLastRow() + 1, 1, 1, gatheringColumns_.length);
  row.setNumberFormat('@');
  row.setValues([gatheringColumns_.map(column => sheetLiteral_(record[column] ?? ''))]);
  SpreadsheetApp.flush();
}

function updateGatheringDecision_(table, record, decision, accountId) {
  const start = gatheringColumns_.indexOf('status') + 1;
  const row = table.sheet.getRange(record.rowNumber, start, 1, 4);
  row.setNumberFormat('@');
  row.setValues([[decision, record.created_at, new Date().toISOString(), accountId]]);
  SpreadsheetApp.flush();
}
