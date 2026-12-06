function writeOwnPhoto_(spreadsheet, memberId, photo) {
  if (photo !== null && !isMemberJpeg_(photo)) return { ok: false, error: 'INVALID_PHOTO' };
  storeMemberPhoto_(spreadsheet, memberId, photo);
  return { ok: true };
}

function isMemberJpeg_(photo) {
  if (typeof photo !== 'string' || photo.length > 133332 || !/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo)) return false;
  try {
    const bytes = Utilities.base64Decode(photo);
    return bytes.length >= 4 && bytes.length < 100000 &&
      (bytes[bytes.length - 2] & 255) === 255 && (bytes[bytes.length - 1] & 255) === 217;
  } catch {
    return false;
  }
}

function readOwnPhoto_(spreadsheet, memberId) {
  if (memberPhotoCell_(spreadsheet, memberId).getDisplayValue() !== memberPhotoRef_(memberId)) return null;
  const sheet = memberPhotoTable_(spreadsheet, false);
  const index = memberPhotoIds_(sheet).indexOf(memberId);
  return index < 0 ? null : memberPhotoAt_(sheet, index + 2);
}

function readDirectoryPhotos_(spreadsheet, memberIds) {
  if (!Array.isArray(memberIds) || !memberIds.length || memberIds.length > 6 ||
      memberIds.some(id => typeof id !== 'string' || !/^MEM-[a-f0-9-]{36}$/.test(id))) {
    return { ok: false, error: 'INVALID_REQUEST' };
  }
  const requested = new Set(memberIds);
  const available = new Set(readSandboxRows_(spreadsheet, 'MEMBERS',
    ['member_id', 'full_name', 'photo_ref'], ['photo_public'])
    .filter(row => requested.has(row.member_id) && isDirectoryMember_(row) &&
      isDirectoryFieldPublic_(row.photo_public) && row.photo_ref === memberPhotoRef_(row.member_id))
    .map(row => row.member_id));
  const sheet = memberPhotoTable_(spreadsheet, false);
  const ids = memberPhotoIds_(sheet);
  const photos = Object.fromEntries([...available].flatMap(id => {
    const index = ids.indexOf(id);
    return index < 0 ? [] : [[id, memberPhotoAt_(sheet, index + 2)]];
  }));
  return { ok: true, photos };
}
