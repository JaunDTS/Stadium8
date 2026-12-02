/**
 * The back-end sends dates as plain strings (e.g. "2026-04-15 17:52:00"). Every screen
 * shows them as "YYYY-MM-DD HH:mm"; a value that can't be read as a date is shown as
 * the back-end sent it.
 */

const ZONE_LESS_DATE_TIME =
  /^(\d{4})[-/](\d{2})[-/](\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;

const ENDS_WITH_TIME_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i;

const twoDigits = (value: number) => String(value).padStart(2, '0');

function zoneLessDateTimeOf(text: string): Date | undefined {
  const match = ZONE_LESS_DATE_TIME.exec(text);
  if (!match) return undefined;
  const [, year, month, day, hours = '00', minutes = '00', seconds = '00'] =
    match;
  const dateTime = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hours),
    Number(minutes),
    Number(seconds),
  );
  // `Date` rolls impossible values over (month 13, 25:00); reject them instead. The hour
  // isn't compared: a wall-clock time in a daylight-saving gap legitimately shifts by an
  // hour, while an impossible hour (24+) already rolls the day over.
  const isRealDateTime =
    dateTime.getFullYear() === Number(year) &&
    dateTime.getMonth() === Number(month) - 1 &&
    dateTime.getDate() === Number(day) &&
    Number(hours) < 24 &&
    dateTime.getMinutes() === Number(minutes);
  return isRealDateTime ? dateTime : undefined;
}

/**
 * Reads a back-end date string. A value without a time zone is the wall-clock time
 * the back-end recorded; a value with one ("Z", "+02:00") is converted to local time.
 * Returns `undefined` when the value isn't a readable date.
 */
export function parseBackendDateTime(
  value: string | null | undefined,
): Date | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const zoneLessDateTime = zoneLessDateTimeOf(text);
  if (zoneLessDateTime) return zoneLessDateTime;
  if (!ENDS_WITH_TIME_ZONE.test(text)) return undefined;
  const zonedDateTime = new Date(text);
  return Number.isNaN(zonedDateTime.getTime()) ? undefined : zonedDateTime;
}

/** "YYYY-MM-DD HH:mm" for a readable back-end date; otherwise the back-end's text unchanged. */
export function formatDateTime(value: string | null | undefined): string {
  const dateTime = parseBackendDateTime(value);
  if (!dateTime) return value ?? '';
  const datePart = [
    dateTime.getFullYear(),
    twoDigits(dateTime.getMonth() + 1),
    twoDigits(dateTime.getDate()),
  ].join('-');
  const timePart = `${twoDigits(dateTime.getHours())}:${twoDigits(dateTime.getMinutes())}`;
  return `${datePart} ${timePart}`;
}
