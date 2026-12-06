function submitGathering_(spreadsheet, account, data) {
  if (typeof data.requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(data.requestId)) {
    return { ok: false, error: 'INVALID_GATHERING' };
  }
  let fields;
  try {
    fields = registrationTextFields_(data, { month: 7, address: 500, maps_url: 500, notes: 500 });
  } catch {
    return { ok: false, error: 'INVALID_GATHERING' };
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(fields.month) || !fields.address ||
      (fields.maps_url && !isGatheringMapsUrl_(fields.maps_url))) {
    return { ok: false, error: 'INVALID_GATHERING' };
  }

  const table = gatheringTable_(spreadsheet, true);
  const existing = table.rows.find(row => row.request_id === data.requestId);
  if (existing) {
    const matches = existing.member_id === account.member_id &&
      Object.entries(fields).every(([key, value]) => existing[key] === value);
    return matches ? { ok: true, status: existing.status } : { ok: false, error: 'REQUEST_CONFLICT' };
  }
  const profile = findSandboxMember_(spreadsheet, account.member_id);
  appendGathering_(table, {
    ...fields, request_id: data.requestId, member_id: account.member_id,
    host_name: profile.full_name, status: 'PENDING', created_at: new Date().toISOString(),
  });
  return { ok: true, status: 'PENDING' };
}

function isGatheringMapsUrl_(value) {
  return /^https:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(?:www\.)?google\.(?:com|co\.id)\/maps(?:[/?#]|$)|maps\.google\.(?:com|co\.id)(?:[/?#]|$))[^\s]*$/i.test(value);
}

function listGatherings_(spreadsheet, account) {
  const { rows } = gatheringTable_(spreadsheet);
  const month = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM');
  const schedule = rows.filter(row => row.status === 'APPROVED' && row.month >= month)
    .sort((left, right) => left.month.localeCompare(right.month))
    .map(row => ({ eventId: row.request_id, month: row.month, hostName: row.host_name, address: row.address,
      mapsUrl: isGatheringMapsUrl_(row.maps_url) ? row.maps_url : '' }));
  const mine = rows.filter(row => row.member_id === account.member_id).reverse()
    .map(row => ({ month: row.month, status: row.status }));
  const hostEvents = rows.filter(row => row.member_id === account.member_id && row.status === 'APPROVED');
  const hostInfaq = hostEvents.length ? listGatheringInfaq_(spreadsheet, hostEvents, false)
    .filter(entry => entry.handedOn) : [];
  return { ok: true, schedule, mine, hostInfaq };
}

function listPendingGatherings_(spreadsheet) {
  const { rows } = gatheringTable_(spreadsheet);
  return { ok: true, requests: rows.filter(row => row.status === 'PENDING')
    .map(row => ({ requestId: row.request_id, month: row.month, hostName: row.host_name,
      address: row.address, mapsUrl: row.maps_url, notes: row.notes })),
    attendanceSummary: summarizeGatheringAttendance_(spreadsheet, rows),
    infaq: listGatheringInfaq_(spreadsheet, rows, true) };
}

function decideGathering_(spreadsheet, account, data) {
  if (typeof data.requestId !== 'string' || !['APPROVED', 'REJECTED'].includes(data.decision)) {
    return { ok: false, error: 'INVALID_GATHERING' };
  }
  const table = gatheringTable_(spreadsheet);
  const record = table.rows.find(row => row.request_id === data.requestId);
  if (!record) return { ok: false, error: 'REQUEST_NOT_FOUND' };
  if (record.status === data.decision) return { ok: true };
  if (record.status !== 'PENDING') return { ok: false, error: 'REQUEST_ALREADY_DECIDED' };
  updateGatheringDecision_(table, record, data.decision, account.account_id);
  return { ok: true };
}
