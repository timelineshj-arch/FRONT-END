const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Returns today's date in YYYY-MM-DD format using the user's local calendar.
 * Avoids UTC conversion so local midnight boundaries are respected.
 */
export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a string is a valid calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const constructed = new Date(year, month - 1, day);
  return (
    constructed.getFullYear() === year &&
    constructed.getMonth() === month - 1 &&
    constructed.getDate() === day
  );
}

/**
 * Formats a YYYY-MM-DD date string for display (e.g., "18 Dec 2026")
 * without constructing a UTC Date that could shift days across timezones.
 */
export function formatDisplayDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) {
    return isoDate;
  }

  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const monthIndex = Number(monthStr) - 1;
  const day = Number(dayStr);
  const monthName = MONTH_SHORT_NAMES[monthIndex] ?? monthStr;

  return `${String(day).padStart(2, "0")} ${monthName} ${yearStr}`;
}

/**
 * Formats an ISO 8601 timestamp for subtle secondary display (e.g., "18 Dec 2026, 12:30 PM").
 */
export function formatCreatedDateTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}
