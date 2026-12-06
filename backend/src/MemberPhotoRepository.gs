const photoColumns_ = ['member_id', 'jpeg_part_1', 'jpeg_part_2', 'jpeg_part_3'];
const photoPartSize_ = 45000;

function memberPhotoRef_(memberId) {
  return 'PHOTO:' + memberId;
}

function memberPhotoCell_(spreadsheet, memberId) {
  const sheet = spreadsheet.getSheetByName('MEMBERS');
  if (!sheet) throw new Error('Tab MEMBERS tidak ditemukan.');
  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const id = headers.indexOf('member_id');
  const photo = headers.indexOf('photo_ref');
  const indexes = rows.map((row, index) => row[id] === memberId ? index + 2 : null)
    .filter(index => index !== null);
  if (id < 0 || photo < 0 || indexes.length !== 1) throw new Error('Profil foto tidak unik atau tidak ditemukan.');
  return sheet.getRange(indexes[0], photo + 1);
}

function memberPhotoTable_(spreadsheet, create) {
  let sheet = spreadsheet.getSheetByName('MEMBER_PHOTOS');
  if (!sheet && create) sheet = spreadsheet.insertSheet('MEMBER_PHOTOS');
  if (!sheet) return null;

  const header = sheet.getRange(1, 1, 1, photoColumns_.length);
  if (!sheet.getLastRow() && create) header.setValues([photoColumns_]);
  if (header.getDisplayValues()[0].some((value, index) => value !== photoColumns_[index])) {
    throw new Error('Header MEMBER_PHOTOS tidak sesuai.');
  }
  return sheet;
}

function memberPhotoIds_(sheet) {
  return !sheet || sheet.getLastRow() < 2 ? [] :
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues().map(([id]) => id);
}

function memberPhotoAt_(sheet, row) {
  return sheet.getRange(row, 2, 1, 3).getDisplayValues()[0].join('');
}

function storeMemberPhoto_(spreadsheet, memberId, photo) {
  const reference = memberPhotoCell_(spreadsheet, memberId);
  const sheet = memberPhotoTable_(spreadsheet, photo !== null);
  const existing = memberPhotoIds_(sheet).indexOf(memberId);
  if (photo === null) {
    reference.clearContent();
    if (existing >= 0) sheet.getRange(existing + 2, 1, 1, photoColumns_.length).clearContent();
  } else {
    const row = existing >= 0 ? existing + 2 : sheet.getLastRow() + 1;
    const chunks = Array.from({ length: 3 }, (_, index) =>
      sheetLiteral_(photo.slice(index * photoPartSize_, (index + 1) * photoPartSize_)));
    const range = sheet.getRange(row, 1, 1, photoColumns_.length);
    range.setNumberFormat('@');
    range.setValues([[memberId, ...chunks]]);
    reference.setValue(memberPhotoRef_(memberId));
  }
  SpreadsheetApp.flush();
}
