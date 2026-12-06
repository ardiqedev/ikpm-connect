function handleGatheringAttendance_(spreadsheet, account, data, save) {
  if (typeof data.eventId !== 'string' || !/^[a-f0-9-]{36}$/.test(data.eventId)) {
    return { ok: false, error: 'INVALID_ATTENDANCE' };
  }

  const month = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM');
  const event = gatheringTable_(spreadsheet).rows.find(row => row.request_id === data.eventId);
  if (!event || event.status !== 'APPROVED' || event.month < month) {
    return { ok: false, error: 'ATTENDANCE_CLOSED' };
  }

  let estimate = null;
  if (save) {
    estimate = data.estimatedInfaq ?? null;
    if (!Number.isSafeInteger(data.attendeeCount) || data.attendeeCount < 1 ||
        (estimate !== null && (!Number.isSafeInteger(estimate) || estimate < 0))) {
      return { ok: false, error: 'INVALID_ATTENDANCE' };
    }
  }

  // The authentication controller holds the same script lock for matching and writing.
  const table = attendanceTable_(spreadsheet, save);
  const matches = table.rows.filter(row => row.event_id === data.eventId && row.account_id === account.account_id);
  if (matches.length > 1) throw new Error('Catatan kehadiran ganda.');
  const existing = matches[0];
  if (!save) return { ok: true, attendance: existing ? {
    attendeeCount: Number(existing.attendee_count),
    estimatedInfaq: existing.estimated_infaq === '' ? null : Number(existing.estimated_infaq),
  } : null };

  writeGatheringAttendance_(table, existing, {
    event_id: data.eventId,
    account_id: account.account_id,
    member_id: account.member_id,
    attendee_count: String(data.attendeeCount),
    estimated_infaq: estimate === null ? '' : String(estimate),
  });
  return { ok: true, attendance: { attendeeCount: data.attendeeCount, estimatedInfaq: estimate } };
}

function summarizeGatheringAttendance_(spreadsheet, gatherings) {
  const eventMonths = new Map();
  const monthly = new Map();
  for (const event of gatherings) {
    if (event.status !== 'APPROVED' || !event.request_id || !/^\d{4}-(0[1-9]|1[0-2])$/.test(event.month)) continue;
    eventMonths.set(event.request_id, event.month);
    if (!monthly.has(event.month)) monthly.set(event.month, { attendees: '0', infaq: '0' });
  }

  for (const row of attendanceTable_(spreadsheet, false).rows) {
    const total = monthly.get(eventMonths.get(row.event_id));
    if (!total) continue;
    if (/^\d{1,16}$/.test(row.attendee_count)) {
      total.attendees = addAttendanceDecimal_(total.attendees, row.attendee_count);
    }
    if (/^\d{1,16}$/.test(row.estimated_infaq)) {
      total.infaq = addAttendanceDecimal_(total.infaq, row.estimated_infaq);
    }
  }

  return [...monthly.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([month, total]) => ({
      month, attendeeCount: total.attendees, estimatedInfaq: total.infaq,
    }));
}

function addAttendanceDecimal_(left, right) {
  let i = left.length - 1;
  let j = right.length - 1;
  let carry = 0;
  let result = '';

  // Sum digits directly so Apps Script can preserve exact rupiah totals.
  while (i >= 0 || j >= 0 || carry) {
    const sum = (i >= 0 ? Number(left[i--]) : 0) + (j >= 0 ? Number(right[j--]) : 0) + carry;
    result = String(sum % 10) + result;
    carry = Math.floor(sum / 10);
  }
  return result.replace(/^0+(?=\d)/, '');
}
