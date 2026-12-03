export type ReminderKind = "get_ready" | "due" | "follow_up" | "snooze";

export type ReminderStage = {
  kind: ReminderKind;
  scheduledFor: Date;
};

export const REMINDER_LEAD_MINUTES = [0, 10, 15, 30] as const;
export const REMINDER_FOLLOW_UP_MINUTES = [20, 30, 60] as const;

type ZonedDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number;
};

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export function getLocalDateKey(date: Date, timeZone: string): string {
  const parts = getZonedDateParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function getLocalWeekday(date: Date, timeZone: string): number {
  return getZonedDateParts(date, timeZone).weekday;
}

export function zonedDateTimeToUtc(
  dateKey: string,
  time: string,
  timeZone: string,
): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const timeMatch = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!dateMatch || !timeMatch || !isValidTimeZone(timeZone)) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = new Date(localAsUtc);

  // Two passes handle offset changes around daylight-saving transitions.
  for (let pass = 0; pass < 2; pass++) {
    const rendered = getZonedDateParts(candidate, timeZone);
    const renderedAsUtc = Date.UTC(
      rendered.year,
      rendered.month - 1,
      rendered.day,
      rendered.hour,
      rendered.minute,
    );
    candidate = new Date(candidate.getTime() + localAsUtc - renderedAsUtc);
  }

  return candidate;
}

export function getLocalDayBounds(date: Date, timeZone: string) {
  const dateKey = getLocalDateKey(date, timeZone);
  const start = zonedDateTimeToUtc(dateKey, "00:00", timeZone);
  const nextKey = addDays(dateKey, 1);
  const end = zonedDateTimeToUtc(nextKey, "00:00", timeZone);
  return start && end ? { dateKey, start, end } : null;
}

export function buildReminderStages(input: {
  dueOn: string;
  dueTime: string;
  timeZone: string;
  minutesBefore: number;
  followUpMinutes: number | null;
  snoozedUntil?: string | null;
}): ReminderStage[] {
  const dueAt = zonedDateTimeToUtc(input.dueOn, input.dueTime, input.timeZone);
  if (!dueAt) return [];

  if (input.snoozedUntil) {
    const snoozedUntil = new Date(input.snoozedUntil);
    if (!Number.isNaN(snoozedUntil.getTime())) {
      return [{ kind: "snooze", scheduledFor: snoozedUntil }];
    }
  }

  const stages: ReminderStage[] = [];
  if (input.minutesBefore > 0) {
    stages.push({
      kind: "get_ready",
      scheduledFor: new Date(dueAt.getTime() - input.minutesBefore * 60_000),
    });
  }
  stages.push({ kind: "due", scheduledFor: dueAt });
  if (input.followUpMinutes) {
    stages.push({
      kind: "follow_up",
      scheduledFor: new Date(dueAt.getTime() + input.followUpMinutes * 60_000),
    });
  }
  return stages;
}

export function isReminderDue(
  scheduledFor: Date,
  now: Date,
  graceMinutes = 12,
): boolean {
  const age = now.getTime() - scheduledFor.getTime();
  return age >= 0 && age <= graceMinutes * 60_000;
}

export function isQuietTime(
  date: Date,
  timeZone: string,
  quietStart: string,
  quietEnd: string,
): boolean {
  const current = getZonedDateParts(date, timeZone);
  const currentMinutes = current.hour * 60 + current.minute;
  const start = parseTimeMinutes(quietStart);
  const end = parseTimeMinutes(quietEnd);
  if (start === null || end === null || start === end) return false;
  return start < end
    ? currentMinutes >= start && currentMinutes < end
    : currentMinutes >= start || currentMinutes < end;
}

export function isMissionScheduledToday(input: {
  frequency: string;
  periodUnit: string;
  customDays: number[] | null;
  weekday: number;
}): boolean {
  if (input.periodUnit !== "day") return false;
  if (input.frequency === "custom") {
    return input.customDays?.includes(input.weekday) ?? false;
  }
  return input.frequency === "daily" || input.frequency === "one_time";
}

export function isTimeValue(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function getZonedDateParts(date: Date, timeZone: string): ZonedDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const values = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    weekday: WEEKDAY_INDEX[values.weekday] ?? 0,
  };
}

function parseTimeMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? hour * 60 + minute : null;
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
