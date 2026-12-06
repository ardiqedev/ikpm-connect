function listGatheringInfaq_(spreadsheet, gatherings, admin) {
  const events = gatherings.filter(row => row.status === 'APPROVED' && row.request_id);
  if (!events.length) return [];
  const { records } = gatheringInfaqTable_(spreadsheet);
  const estimates = new Map(events.map(event => [event.request_id, '0']));
  if (admin) {
    for (const row of attendanceTable_(spreadsheet, false).rows) {
      if (estimates.has(row.event_id) && /^\d{1,16}$/.test(row.estimated_infaq)) {
        estimates.set(row.event_id, addAttendanceDecimal_(estimates.get(row.event_id), row.estimated_infaq));
      }
    }
  }

  return events.sort((a, b) => b.month.localeCompare(a.month)).map(event => {
    const record = records.get(event.request_id);
    const receipt = {
      eventId: event.request_id, month: event.month,
      handedAmount: record?.handed_amount ?? '', handedOn: record?.handed_on ?? '',
      received: Boolean(record?.received_at),
    };
    return admin ? { ...receipt, hostName: event.host_name, estimated: estimates.get(event.request_id),
      collected: record?.collected_amount ?? '' } : receipt;
  });
}

function changeGatheringInfaq_(spreadsheet, account, action, data) {
  if (typeof data.eventId !== 'string' || !/^[a-f0-9-]{36}$/.test(data.eventId)) {
    return { ok: false, error: 'INVALID_INFAQ' };
  }
  const event = gatheringTable_(spreadsheet).rows.find(row => row.request_id === data.eventId);
  if (!event || event.status !== 'APPROVED') return { ok: false, error: 'EVENT_UNAVAILABLE' };
  if (action === 'gathering.infaq.confirm' ? event.member_id !== account.member_id : account.role !== 'ADMIN') {
    return { ok: false, error: 'FORBIDDEN' };
  }
  const table = gatheringInfaqTable_(spreadsheet, action === 'gathering.infaq.record');
  const existing = table.records.get(data.eventId);
  const record = { ...existing, event_id: data.eventId };
  const now = new Date().toISOString();

  if (action === 'gathering.infaq.record') {
    if (!Number.isSafeInteger(data.amount) || data.amount < 0) return { ok: false, error: 'INVALID_INFAQ' };
    const amount = String(data.amount);
    if (record.collected_amount === amount) return { ok: true };
    if (record.handed_on) return { ok: false, error: 'INFAQ_ALREADY_HANDED' };
    record.collected_amount = amount;
    record.collected_at = now;
    record.recorded_by = account.account_id;
  } else if (action === 'gathering.infaq.handover') {
    if (!record.collected_amount || Number(record.collected_amount) <= 0 ||
        data.expectedAmount !== record.collected_amount) return { ok: false, error: 'INFAQ_TOTAL_CHANGED' };
    const today = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
    if (typeof data.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
        data.date > today || !isRegistrationBirthDate_(data.date)) {
      return { ok: false, error: 'INVALID_INFAQ' };
    }
    if (record.handed_on === data.date) return { ok: true };
    if (record.handed_on) return { ok: false, error: 'INFAQ_ALREADY_HANDED' };
    record.handed_amount = record.collected_amount;
    record.handed_on = data.date;
    record.handed_by = account.account_id;
  } else {
    if (!record.handed_on) return { ok: false, error: 'INFAQ_NOT_HANDED' };
    if (record.received_at) return { ok: true };
    record.received_at = now;
    record.received_by = account.account_id;
  }

  writeGatheringInfaq_(table, record);
  return { ok: true };
}
