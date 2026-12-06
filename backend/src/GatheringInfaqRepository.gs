const gatheringInfaqColumns_ = ['event_id', 'collected_amount', 'collected_at', 'recorded_by',
  'handed_amount', 'handed_on', 'handed_by', 'received_at', 'received_by'];

function gatheringInfaqTable_(spreadsheet, create = false) {
  let sheet = spreadsheet.getSheetByName('GATHERING_INFAQ');
  if (!sheet && create) sheet = spreadsheet.insertSheet('GATHERING_INFAQ');
  if (!sheet) return { sheet: null, records: new Map() };
  const header = sheet.getRange(1, 1, 1, gatheringInfaqColumns_.length);
  if (!sheet.getLastRow() && create) header.setValues([gatheringInfaqColumns_]);
  if (!sheet.getLastRow()) return { sheet, records: new Map() };
  if (header.getDisplayValues()[0].some((value, index) => value !== gatheringInfaqColumns_[index])) {
    throw new Error('Header GATHERING_INFAQ tidak sesuai.');
  }
  const count = sheet.getLastRow() - 1;
  const rows = count ? sheet.getRange(2, 1, count, gatheringInfaqColumns_.length).getDisplayValues() : [];
  const records = new Map();
  rows.forEach((row, index) => {
    if (!row[0]) return;
    if (records.has(row[0])) throw new Error('Catatan infaq acara ganda.');
    records.set(row[0], { rowNumber: index + 2,
      ...Object.fromEntries(gatheringInfaqColumns_.map((column, field) => [column, row[field]])) });
  });
  return { sheet, records };
}

function writeGatheringInfaq_(table, record) {
  const row = table.sheet.getRange(record.rowNumber ?? table.sheet.getLastRow() + 1, 1, 1, gatheringInfaqColumns_.length);
  row.setNumberFormat('@');
  row.setValues([gatheringInfaqColumns_.map(column => sheetLiteral_(record[column] ?? ''))]);
  SpreadsheetApp.flush();
}
