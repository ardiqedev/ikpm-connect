function readRegistrationRegionIndex_(spreadsheet) {
  const regions = spreadsheet.getSheetByName('REGIONS')
    ? readSandboxRegionIndex_(spreadsheet)
    : new Map();
  // Kabupaten Wonosobo and its districts, listed in Kemendagri code order
  // in the Kabupaten Wonosobo population profile.
  const regencyCode = '33.07';
  const districts = [
    'Wadaslintang', 'Kepil', 'Sapuran', 'Kaliwiro', 'Leksono',
    'Selomerto', 'Kalikajar', 'Kertek', 'Wonosobo', 'Watumalang',
    'Mojotengah', 'Garung', 'Kejajar', 'Sukoharjo', 'Kalibawang',
  ];
  const defaults = [
    { region_code: regencyCode, parent_code: '', level: 'REGENCY', name: 'Kabupaten Wonosobo' },
    ...districts.map((name, index) => ({
      region_code: regencyCode + '.' + String(index + 1).padStart(2, '0'),
      parent_code: regencyCode,
      level: 'DISTRICT',
      name,
    })),
  ];

  for (const region of defaults) {
    if (!regions.has(region.region_code)) {
      regions.set(region.region_code, { ...region, is_active: 'TRUE' });
    }
  }
  return regions;
}
