export type DutyStatusLabel = 'On Shift' | 'Upcoming' | 'Completed' | 'Unassigned';

export function getZonedDateAndMinutes(
  timezone: string,
  referenceDate = new Date(),
): {
  dateStr: string;
  yesterdayStr: string;
  minutes: number;
} {
  let tz = timezone || 'Asia/Kolkata';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(referenceDate);
  } catch {
    tz = 'Asia/Kolkata';
  }

  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(referenceDate);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hh = Number.parseInt(map.hour ?? '0', 10);
  const mm = Number.parseInt(map.minute ?? '0', 10);
  const minutes = (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0);

  const yesterdayDate = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000);
  const yParts = fmt.formatToParts(yesterdayDate);
  const yMap: Record<string, string> = {};
  for (const p of yParts) {
    if (p.type !== 'literal') yMap[p.type] = p.value;
  }
  const yesterdayStr = `${yMap.year}-${yMap.month}-${yMap.day}`;

  return { dateStr, yesterdayStr, minutes };
}

export function parseTimeMinutes(timeStr: string): number {
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  const hh = Number.parseInt(match[1] ?? '0', 10);
  const mm = Number.parseInt(match[2] ?? '0', 10);
  return (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0);
}

export function parseTimeRangeMinutes(timeRange: string): { startMin: number; endMin: number } | null {
  const matches = Array.from(timeRange.matchAll(/(\d{1,2}:\d{2})/g));
  if (matches.length < 2) return null;
  return {
    startMin: parseTimeMinutes(matches[0][1]),
    endMin: parseTimeMinutes(matches[1][1]),
  };
}

export function computeShiftStatus(
  shiftDate: string,
  timeRange: string,
  hasAssignee: boolean,
  storedStatus: string,
  todayStr: string,
  yesterdayStr: string,
  nowMin: number,
): 'on_shift' | 'upcoming' | 'unassigned' | 'completed' {
  if (!hasAssignee || storedStatus === 'unassigned') {
    return 'unassigned';
  }
  if (storedStatus === 'completed') {
    return 'completed';
  }
  const parsed = parseTimeRangeMinutes(timeRange);
  if (!parsed) {
    return storedStatus === 'on_shift' ? 'on_shift' : 'upcoming';
  }
  const { startMin, endMin } = parsed;
  const crossesMidnight = endMin <= startMin;

  if (shiftDate === yesterdayStr) {
    if (crossesMidnight && nowMin < endMin) {
      return 'on_shift';
    }
    return 'completed';
  }
  if (shiftDate < yesterdayStr) {
    return 'completed';
  }
  if (shiftDate > todayStr) {
    return 'upcoming';
  }
  // shiftDate === todayStr
  if (!crossesMidnight) {
    if (nowMin < startMin) return 'upcoming';
    if (nowMin < endMin) return 'on_shift';
    return 'completed';
  }
  if (nowMin >= startMin) return 'on_shift';
  return 'upcoming';
}

export function computeDutyStatusFromShift(
  shiftLabel: string | null | undefined,
  options: {
    employmentStatus?: string;
    timezone: string;
    now?: Date;
  },
): DutyStatusLabel {
  if (options.employmentStatus && options.employmentStatus !== 'active') {
    return 'Unassigned';
  }
  const raw = shiftLabel?.trim() ?? '';
  if (!raw || raw.toLowerCase() === 'unassigned') {
    return 'Unassigned';
  }
  const parsed = parseTimeRangeMinutes(raw);
  if (!parsed) {
    return 'Unassigned';
  }

  const { startMin, endMin } = parsed;
  const { minutes: nowMin } = getZonedDateAndMinutes(options.timezone, options.now);
  const crossesMidnight = endMin <= startMin;

  if (!crossesMidnight) {
    if (nowMin < startMin) return 'Upcoming';
    if (nowMin < endMin) return 'On Shift';
    return 'Completed';
  }

  // Overnight shift (e.g. 22:00 – 06:00)
  if (nowMin >= startMin || nowMin < endMin) {
    return 'On Shift';
  }
  return 'Completed';
}
