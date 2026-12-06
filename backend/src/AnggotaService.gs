function readSandboxMember_(spreadsheet) {
  const member = findSandboxMember_(spreadsheet, 'TEST-001');

  const regions = readSandboxRegionIndex_(spreadsheet);
  const regency = requireSandboxRegion_(regions, member.regency_code, 'REGENCY', '');
  const district = requireSandboxRegion_(regions, member.district_code, 'DISTRICT', regency.region_code);
  const village = requireSandboxRegion_(regions, member.village_code, 'VILLAGE', district.region_code);

  return {
    memberId: member.member_id,
    fullName: member.full_name,
    alumniYear: member.alumni_year,
    regency: regency.name,
    district: district.name,
    village: village.name,
  };
}

function requireSandboxRegion_(regions, code, level, parentCode) {
  const region = regions.get(code);
  if (!region || region.level !== level || region.parent_code !== parentCode ||
      region.is_active.toUpperCase() !== 'TRUE' || !region.name) {
    throw new Error('Periksa kode, level, parent_code, nama, dan status wilayah ' + level + ' di REGIONS.');
  }
  return region;
}

function buildSandboxMemberResponse_(spreadsheetId) {
  const member = readSandboxMember_(openSandboxSpreadsheet_(spreadsheetId));
  const fixture = {
    memberId: 'TEST-001',
    fullName: 'Anggota Contoh',
    alumniYear: '2015',
    regency: 'Kabupaten Contoh',
    district: 'Kecamatan Contoh',
    village: 'Desa Contoh',
  };
  // An anonymous request may only receive the exact synthetic fixture.
  if (Object.keys(fixture).every(key => member[key] === fixture[key])) {
    return { ok: true, member: fixture };
  }
  return { ok: false, error: 'SANDBOX_FIXTURE_UNAVAILABLE' };
}

function saveSandboxRegistrationFixture_(spreadsheet) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const regions = readSandboxRegionIndex_(spreadsheet);
    const regency = requireSandboxRegion_(regions, 'TEST-KAB', 'REGENCY', '');
    const district = requireSandboxRegion_(regions, 'TEST-KEC', 'DISTRICT', regency.region_code);
    const village = requireSandboxRegion_(regions, 'TEST-DESA', 'VILLAGE', district.region_code);
    const member = {
      member_id: 'TEST-002',
      full_name: 'Profil Simpan Contoh',
      nickname: 'Contoh',
      gender: 'Laki-laki',
      birth_place: 'Kota Contoh',
      birth_date: '2000-01-15',
      alumni_year: 2018,
      last_grade: '6',
      regency_code: regency.region_code,
      district_code: district.region_code,
      village_code: village.region_code,
      address: 'Alamat Fiktif',
      whatsapp: '080000000002',
      email: 'profil-simpan@example.com',
    };

    return saveSandboxMember_(spreadsheet, member);
  } finally {
    lock.releaseLock();
  }
}
function listRegistrationRegions_(spreadsheet) {
  return [...readRegistrationRegionIndex_(spreadsheet).values()]
    .filter(row => !row.region_code.startsWith('TEST-') &&
      ['REGENCY', 'DISTRICT', 'VILLAGE'].includes(row.level) &&
      row.is_active.toUpperCase() === 'TRUE' && row.name)
    .map(row => ({ code: row.region_code, parentCode: row.parent_code, level: row.level, name: row.name }));
}

function saveRegistrationProfile_(spreadsheet, data, account) {
  let profile;
  let activities;
  if (!Array.isArray(data?.activities) || data.activities.length > 10) {
    return { ok: false, error: 'INVALID_PROFILE' };
  }
  const visibility = data.visibility;
  if (visibility !== undefined && (typeof visibility?.photo !== 'boolean' ||
      typeof visibility?.profession !== 'boolean')) {
    return { ok: false, error: 'INVALID_PROFILE' };
  }

  try {
    profile = registrationTextFields_(data.profile, {
      full_name: 150, nickname: 80, gender: 20, birth_place: 100, birth_date: 10,
      alumni_year: 4, last_grade: 40, regency_code: 40, district_code: 40, village_name: 100,
      address: 500, whatsapp: 25, email: 254, maps_url: 500, facebook_url: 500,
      instagram_url: 500, tiktok_url: 500, youtube_url: 500, linkedin_url: 500, website_url: 500,
    });
    activities = data.activities.map(activity => registrationTextFields_(activity, {
      profession_category: 50, profession_other: 100, occupation: 150, position: 150,
      organization: 150, expertise: 300, description: 750,
    })).filter(activity => Object.values(activity).some(Boolean));
  } catch {
    return { ok: false, error: 'INVALID_PROFILE' };
  }

  profile.whatsapp = profile.whatsapp.replaceAll(' ', '');
  if (!profile.full_name || !profile.last_grade || !profile.village_name ||
      !['Laki-laki', 'Perempuan'].includes(profile.gender) ||
      !/^\d{4}$/.test(profile.alumni_year) || !/^\+?\d{8,15}$/.test(profile.whatsapp) ||
      (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) ||
      (profile.birth_date && !isRegistrationBirthDate_(profile.birth_date)) ||
      Object.entries(profile).some(([key, value]) => key.endsWith('_url') && value && !/^https?:\/\/[^\s]+$/i.test(value)) ||
      activities.some(activity => activity.profession_category === 'lainnya' && !activity.profession_other)) {
    return { ok: false, error: 'INVALID_PROFILE' };
  }

  try {
    const regions = readRegistrationRegionIndex_(spreadsheet);
    if ([profile.regency_code, profile.district_code].some(code => code.startsWith('TEST-'))) {
      return { ok: false, error: 'INVALID_REGION' };
    }
    const regency = requireSandboxRegion_(regions, profile.regency_code, 'REGENCY', '');
    const district = requireSandboxRegion_(regions, profile.district_code, 'DISTRICT', regency.region_code);
    profile.village_code = findRegistrationVillageCode_(regions, district.region_code, profile.village_name);
  } catch {
    return { ok: false, error: 'INVALID_REGION' };
  }
  if (!account.member_id && !/^ACC-[a-f0-9-]{36}$/.test(account.account_id)) {
    return { ok: false, error: 'AUTH_UNAVAILABLE' };
  }

  const memberId = account.member_id || 'MEM-' + account.account_id.slice(4);
  const prepared = prepareRegistrationActivities_(spreadsheet, memberId, activities);
  ensureRegistrationProfileColumns_(spreadsheet);
  if (visibility) {
    profile.photo_public = visibility.photo ? 'TRUE' : 'FALSE';
    profile.profession_public = visibility.profession ? 'TRUE' : 'FALSE';
  }
  saveSandboxMember_(spreadsheet, { ...profile, member_id: memberId, alumni_year: Number(profile.alumni_year) },
    Boolean(account.member_id));
  appendRegistrationActivities_(prepared);
  if (!account.member_id) linkAccountProfile_(spreadsheet, account.account_id, memberId);
  return { ok: true, memberId };
}

function readOwnProfile_(spreadsheet, account) {
  if (!account.member_id) return { ok: true, profile: null };
  return { ok: true, ...readOwnedMember_(spreadsheet, account.member_id), hasPhoto:
    memberPhotoCell_(spreadsheet, account.member_id).getDisplayValue() === memberPhotoRef_(account.member_id) };
}

function listMemberDirectory_(spreadsheet) {
  const profiles = readSandboxRows_(spreadsheet, 'MEMBERS', ['member_id', 'full_name',
    'alumni_year', 'regency_code', 'district_code', 'photo_ref'], ['photo_public', 'profession_public']);
  const regions = readRegistrationRegionIndex_(spreadsheet);
  const professionIds = new Set(profiles.filter(profile =>
    isDirectoryMember_(profile) && isDirectoryFieldPublic_(profile.profession_public)).map(profile => profile.member_id));
  const professions = directoryProfessions_(spreadsheet, professionIds);

  return profiles
    .filter(isDirectoryMember_)
    .map(profile => {
      const district = regions.get(profile.district_code);
      const districtName = district?.level === 'DISTRICT' && district.parent_code === profile.regency_code &&
        district.is_active.toUpperCase() === 'TRUE' ? district.name : '';
      const card = { name: profile.full_name, alumniYear: profile.alumni_year, district: districtName };
      if (isDirectoryFieldPublic_(profile.photo_public) && profile.photo_ref === memberPhotoRef_(profile.member_id)) {
        card.photoKey = profile.member_id;
      }
      const profession = professions.get(profile.member_id);
      if (profession) card.profession = profession;
      return card;
    })
    .sort((left, right) => left.name.localeCompare(right.name, 'id'));
}

function isDirectoryFieldPublic_(value) {
  return value?.toUpperCase() === 'TRUE';
}

function directoryProfessions_(spreadsheet, memberIds) {
  const result = new Map();
  if (!memberIds.size || !spreadsheet.getSheetByName('MEMBER_ACTIVITIES')) return result;

  const labels = new Map([
    ['pendidikan', 'Pendidikan'], ['keagamaan', 'Keagamaan'], ['teknologi', 'Teknologi'],
    ['kesehatan', 'Kesehatan'], ['perdagangan', 'Perdagangan'],
    ['pertanian', 'Pertanian, Peternakan, dan Perikanan'],
    ['pemerintahan', 'Pemerintahan dan Layanan Publik'], ['keuangan', 'Keuangan dan Administrasi'],
    ['industri', 'Industri dan Teknik'], ['kreatif', 'Kreatif dan Media'],
    ['jasa', 'Jasa dan Pariwisata'], ['lainnya', 'Lainnya'],
  ]);
  const activities = readSandboxRows_(spreadsheet, 'MEMBER_ACTIVITIES',
    ['member_id', 'activity_id', 'profession_category']);
  activities.sort((left, right) => left.activity_id.localeCompare(right.activity_id, 'id', { numeric: true }));
  for (const activity of activities) {
    const label = labels.get(activity.profession_category);
    if (label && memberIds.has(activity.member_id) && !result.has(activity.member_id)) {
      result.set(activity.member_id, label);
    }
  }
  return result;
}

function isDirectoryMember_(profile) {
  return Boolean(profile.member_id && !profile.member_id.startsWith('TEST-') && profile.full_name);
}

function findRegistrationVillageCode_(regions, districtCode, villageName) {
  const normalize = value => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const wanted = normalize(villageName);
  const matches = [...regions.values()].filter(row =>
    row.level === 'VILLAGE' && row.parent_code === districtCode &&
    !row.region_code.startsWith('TEST-') && row.is_active.toUpperCase() === 'TRUE' &&
    normalize(row.name) === wanted);
  return matches.length === 1 ? matches[0].region_code : '';
}

function registrationTextFields_(input, limits) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid object');
  return Object.fromEntries(Object.entries(limits).map(([key, limit]) => {
    const value = input[key] ?? '';
    if (typeof value !== 'string' || value.length > limit) throw new Error('Invalid field');
    return [key, value.trim()];
  }));
}

function isRegistrationBirthDate_(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && date <= new Date();
}
