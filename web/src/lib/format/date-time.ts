/**
 * The back-end sends dates as plain strings (e.g. "2026-04-15 17:52:00.817"). Every
 * screen shows them as "YYYY-MM-DD HH:mm" in the viewer's local time; a value that can't
 * be read as a date is shown as the back-end sent it.
 *
 * A value without a time zone means different things per field: most are the wall-clock
 * time the back-end recorded (`parseBackendDateTime` / `formatDateTime`), while some are
 * UTC (`parseBackendUtcDateTime` / `formatUtcDateTime`, e.g. a file's `ProcessDate`).
 */

const ZONE_LESS_DATE_TIME =
  /^(\d{4})[-/](\d{2})[-/](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?$/;

const ENDS_WITH_TIME_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

const twoDigits = (value: number) => String(value).padStart(2, '0');

interface DateTimeParts {
  year: number;
  /** 0-based, as `Date` expects. */
  monthIndex: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  milliseconds: number;
}

function zoneLessPartsOf(text: string): DateTimeParts | undefined {
  const match = ZONE_LESS_DATE_TIME.exec(text);
  if (!match) return undefined;
  const [
    ,
    year,
    month,
    day,
    hours = '00',
    minutes = '00',
    seconds = '00',
    secondFraction = '',
  ] = match;
  return {
    year: Number(year),
    monthIndex: Number(month) - 1,
    day: Number(day),
    hours: Number(hours),
    minutes: Number(minutes),
    seconds: Number(seconds),
    // Steps within one second are only told apart by their milliseconds.
    milliseconds: Number(secondFraction.padEnd(3, '0').slice(0, 3)),
  };
}

/** A zone-less value read as the back-end's local wall-clock time. */
function wallClockDateTimeOf(parts: DateTimeParts): Date | undefined {
  const dateTime = new Date(
    parts.year,
    parts.monthIndex,
    parts.day,
    parts.hours,
    parts.minutes,
    parts.seconds,
    parts.milliseconds,
  );
  // `Date` rolls impossible values over (month 13, 25:00); reject them instead. The hour
  // isn't compared: a wall-clock time in a daylight-saving gap legitimately shifts by an
  // hour, while an impossible hour (24+) already rolls the day over.
  const isRealDateTime =
    dateTime.getFullYear() === parts.year &&
    dateTime.getMonth() === parts.monthIndex &&
    dateTime.getDate() === parts.day &&
    parts.hours < 24 &&
    dateTime.getMinutes() === parts.minutes;
  return isRealDateTime ? dateTime : undefined;
}

/** A zone-less value read as UTC. */
function utcDateTimeOf(parts: DateTimeParts): Date | undefined {
  const dateTime = new Date(
    Date.UTC(
      parts.year,
      parts.monthIndex,
      parts.day,
      parts.hours,
      parts.minutes,
      parts.seconds,
      parts.milliseconds,
    ),
  );
  const isRealDateTime =
    dateTime.getUTCFullYear() === parts.year &&
    dateTime.getUTCMonth() === parts.monthIndex &&
    dateTime.getUTCDate() === parts.day &&
    dateTime.getUTCHours() === parts.hours &&
    dateTime.getUTCMinutes() === parts.minutes;
  return isRealDateTime ? dateTime : undefined;
}

function parseWith(
  value: string | null | undefined,
  readZoneLess: (parts: DateTimeParts) => Date | undefined,
): Date | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const zoneLessParts = zoneLessPartsOf(text);
  if (zoneLessParts) return readZoneLess(zoneLessParts);
  if (!ENDS_WITH_TIME_ZONE.test(text)) return undefined;
  const zonedDateTime = new Date(text);
  return Number.isNaN(zonedDateTime.getTime()) ? undefined : zonedDateTime;
}

/**
 * Reads a back-end date string, keeping milliseconds. A value without a time zone is
 * the wall-clock time the back-end recorded; a value with one ("Z", "+02:00") is
 * converted to local time. Returns `undefined` when the value isn't a readable date.
 */
export function parseBackendDateTime(
  value: string | null | undefined,
): Date | undefined {
  return parseWith(value, wallClockDateTimeOf);
}

/**
 * Reads a back-end date string whose zone-less form is UTC (e.g. a file's
 * `ProcessDate`), keeping milliseconds. A value with a time zone keeps its own zone.
 * Returns `undefined` when the value isn't a readable date.
 */
export function parseBackendUtcDateTime(
  value: string | null | undefined,
): Date | undefined {
  return parseWith(value, utcDateTimeOf);
}

function localDisplayOf(dateTime: Date): string {
  const datePart = [
    dateTime.getFullYear(),
    twoDigits(dateTime.getMonth() + 1),
    twoDigits(dateTime.getDate()),
  ].join('-');
  const timePart = `${twoDigits(dateTime.getHours())}:${twoDigits(dateTime.getMinutes())}`;
  return `${datePart} ${timePart}`;
}

/** "YYYY-MM-DD HH:mm" for a readable back-end wall-clock date; otherwise the back-end's text unchanged. */
export function formatDateTime(value: string | null | undefined): string {
  const dateTime = parseBackendDateTime(value);
  return dateTime ? localDisplayOf(dateTime) : (value ?? '');
}

/** "YYYY-MM-DD HH:mm" local time for a readable back-end UTC date; otherwise the back-end's text unchanged. */
export function formatUtcDateTime(value: string | null | undefined): string {
  const dateTime = parseBackendUtcDateTime(value);
  return dateTime ? localDisplayOf(dateTime) : (value ?? '');
}
