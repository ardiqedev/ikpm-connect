function findSandboxMember_(spreadsheet, memberId) {
  const members = readSandboxRows_(spreadsheet, 'MEMBERS', [
    'member_id', 'full_name', 'alumni_year', 'regency_code', 'district_code', 'village_code',
  ]);
  const member = members.find(row => row.member_id === memberId);
  if (!member) throw new Error('Profil anggota tidak ditemukan di tab MEMBERS.');
  return member;
}

function readSandboxRegionIndex_(spreadsheet) {
  const rows = readSandboxRows_(spreadsheet, 'REGIONS', [
    'region_code', 'parent_code', 'level', 'name', 'is_active',
  ]);
  const regions = new Map();
  for (const region of rows) {
    if (!region.region_code) continue;
    if (regions.has(region.region_code)) throw new Error('Kode wilayah duplikat di REGIONS.');
    regions.set(region.region_code, region);
  }
  return regions;
}

function readSandboxRows_(spreadsheet, tabName, requiredHeaders, optionalHeaders = []) {
  const sheet = spreadsheet.getSheetByName(tabName);
  if (!sheet) throw new Error('Tab ' + tabName + ' tidak ditemukan.');

  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const fields = [...requiredHeaders, ...optionalHeaders];
  const columns = fields.map(header => {
    const index = headers.indexOf(header);
    if (index === -1 && requiredHeaders.includes(header)) {
      throw new Error('Header ' + header + ' tidak ditemukan di ' + tabName + '.');
    }
    return index;
  });

  return rows.map(row => Object.fromEntries(
    fields.map((header, index) => [header, (row[columns[index]] ?? '').trim()]),
  ));
}
function openSandboxSpreadsheet_(spreadsheetId) {
  return SpreadsheetApp.openById(spreadsheetId);
}

function saveSandboxMember_(spreadsheet, member, updateExisting = false) {
  const sheet = spreadsheet.getSheetByName('MEMBERS');
  if (!sheet) throw new Error('Tab MEMBERS tidak ditemukan.');

  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const fields = Object.keys(member);
  const requiredHeaders = [...fields, 'created_at', 'updated_at'];
  for (const header of requiredHeaders) {
    if (headers.filter(value => value === header).length !== 1) {
      throw new Error('Header MEMBERS harus ada tepat satu kali: ' + header);
    }
  }

  const idColumn = headers.indexOf('member_id');
  const matches = rows.map((row, index) => row[idColumn] === member.member_id ? index + 2 : null)
    .filter(rowNumber => rowNumber !== null);
  if (matches.length > 1) throw new Error('ID profil dummy terduplikasi di MEMBERS.');

  const existingRow = matches[0];
  const rowNumber = existingRow ?? sheet.getLastRow() + 1;
  const range = sheet.getRange(rowNumber, 1, 1, headers.length);
  if (!existingRow) {
    const now = new Date().toISOString();
    const record = { ...member, created_at: now, updated_at: now };
    range.setNumberFormat('@');
    sheet.getRange(rowNumber, headers.indexOf('alumni_year') + 1).setNumberFormat('0');
    range.setValues([headers.map(header => Object.prototype.hasOwnProperty.call(record, header)
      ? sheetLiteral_(record[header]) : '')]);
    SpreadsheetApp.flush();
  } else if (updateExisting) {
    const existing = rows[existingRow - 2];
    for (const field of fields) {
      const column = headers.indexOf(field);
      if (existing[column] === String(member[field])) continue;
      const cell = sheet.getRange(rowNumber, column + 1);
      cell.setNumberFormat(field === 'alumni_year' ? '0' : '@');
      cell.setValue(sheetLiteral_(member[field]));
    }
    sheet.getRange(rowNumber, headers.indexOf('updated_at') + 1).setValue(new Date().toISOString());
    SpreadsheetApp.flush();
  }

  const [saved] = range.getDisplayValues();
  if (!fields.every(field => saved[headers.indexOf(field)] === String(member[field]))) {
    throw new Error('Hasil baca balik tidak cocok untuk profil dummy ' + member.member_id + '.');
  }

  return {
    status: existingRow ? 'ALREADY_EXISTS' : 'CREATED',
    memberId: member.member_id,
    row: rowNumber,
    whatsapp: saved[headers.indexOf('whatsapp')],
    birthDate: saved[headers.indexOf('birth_date')],
  };
}

function sheetLiteral_(value) {
  return typeof value === 'string' && /^[=+\-@']/.test(value) ? "'" + value : value;
}

function prepareRegistrationActivities_(spreadsheet, memberId, activities) {
  const columns = ['activity_id', 'member_id', 'profession_category', 'profession_other',
    'occupation', 'position', 'organization', 'expertise', 'description'];
  let sheet = spreadsheet.getSheetByName('MEMBER_ACTIVITIES');
  if (!sheet) {
    if (!activities.length) return null;
    sheet = spreadsheet.insertSheet('MEMBER_ACTIVITIES');
    sheet.getRange(1, 1, 1, columns.length).setValues([columns]);
  }

  const [headers, ...rows] = sheet.getDataRange().getDisplayValues();
  const indexes = new Map(columns.map(column => [column, headers.indexOf(column)]));
  if (columns.some(column => indexes.get(column) === -1 ||
      headers.indexOf(column) !== headers.lastIndexOf(column))) {
    throw new Error('Header MEMBER_ACTIVITIES tidak sesuai.');
  }

  const records = activities.map((activity, index) => ({
    ...activity, activity_id: memberId + '-' + (index + 1), member_id: memberId,
  }));
  const existing = new Map();
  rows.forEach((row, index) => {
    if (row[indexes.get('member_id')] !== memberId) return;
    const id = row[indexes.get('activity_id')];
    if (existing.has(id)) throw new Error('ID aktivitas duplikat.');
    existing.set(id, { row, rowNumber: index + 2 });
  });
  const updates = [];
  const pending = records.filter(record => {
    const match = existing.get(record.activity_id);
    if (!match) return true;
    existing.delete(record.activity_id);
    if (columns.some(column => match.row[indexes.get(column)] !== record[column])) {
      updates.push({ rowNumber: match.rowNumber, record });
    }
    return false;
  });
  return { sheet, headers, pending, updates, removed: [...existing.values()] };
}

function appendRegistrationActivities_(prepared) {
  if (!prepared) return;
  const { sheet, headers, pending, updates, removed } = prepared;
  for (const { rowNumber, record } of updates) writeRegistrationActivities_(sheet, headers, rowNumber, [record]);
  if (pending.length) writeRegistrationActivities_(sheet, headers, sheet.getLastRow() + 1, pending);
  for (const { rowNumber } of removed) sheet.getRange(rowNumber, 1, 1, headers.length).clearContent();
  SpreadsheetApp.flush();
}

function writeRegistrationActivities_(sheet, headers, rowNumber, records) {
  const expected = records.map(activity => headers.map(header =>
    Object.prototype.hasOwnProperty.call(activity, header) ? activity[header] : ''));
  const rows = expected.map(row => row.map(sheetLiteral_));
  const range = sheet.getRange(rowNumber, 1, rows.length, headers.length);
  range.setNumberFormat('@');
  range.setValues(rows);
  SpreadsheetApp.flush();

  const saved = range.getDisplayValues();
  if (saved.some((row, index) => row.some((value, column) =>
    value !== expected[index][column]))) {
    throw new Error('Hasil baca balik aktivitas tidak cocok.');
  }
}

function readOwnedMember_(spreadsheet, memberId) {
  const profileTab = spreadsheet.getSheetByName('MEMBERS');
  if (!profileTab) throw new Error('Tab MEMBERS tidak ditemukan.');
  const [headers, ...rows] = profileTab.getDataRange().getDisplayValues();
  const columns = ['full_name', 'nickname', 'gender', 'birth_place', 'birth_date', 'alumni_year',
    'last_grade', 'regency_code', 'district_code', 'village_name', 'address', 'whatsapp', 'email',
    'maps_url', 'facebook_url', 'instagram_url', 'tiktok_url', 'youtube_url', 'linkedin_url', 'website_url'];
  const member = rows.find(row => row[headers.indexOf('member_id')] === memberId);
  if (!member) throw new Error('Profil yang ditautkan tidak ditemukan.');
  const profile = Object.fromEntries(columns.map(column => [column, member[headers.indexOf(column)] ?? '']));
  const activities = spreadsheet.getSheetByName('MEMBER_ACTIVITIES') ?
    readSandboxRows_(spreadsheet, 'MEMBER_ACTIVITIES', ['member_id', 'activity_id', 'profession_category',
      'profession_other', 'occupation', 'position', 'organization', 'expertise', 'description'])
      .filter(activity => activity.member_id === memberId)
      .sort((left, right) => left.activity_id.localeCompare(right.activity_id, undefined, { numeric: true }))
      .map(({ member_id, activity_id, ...activity }) => activity) : [];
  return { profile, activities, visibility: {
    photo: isDirectoryFieldPublic_(member[headers.indexOf('photo_public')]),
    profession: isDirectoryFieldPublic_(member[headers.indexOf('profession_public')]),
  } };
}

function ensureRegistrationProfileColumns_(spreadsheet) {
  const sheet = spreadsheet.getSheetByName('MEMBERS');
  if (!sheet) throw new Error('Tab MEMBERS tidak ditemukan.');

  const lastColumn = sheet.getLastColumn();
  if (!lastColumn) throw new Error('Header MEMBERS belum tersedia.');
  const [headers] = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues();
  const missing = ['village_name', 'photo_public', 'profession_public'].filter(header => !headers.includes(header));
  if (!missing.length) return;

  const extra = lastColumn + missing.length - sheet.getMaxColumns();
  if (extra > 0) sheet.insertColumnsAfter(sheet.getMaxColumns(), extra);
  sheet.getRange(1, lastColumn + 1, 1, missing.length).setValues([missing]);
}
