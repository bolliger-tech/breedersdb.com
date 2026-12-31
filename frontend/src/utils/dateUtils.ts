import type { Locale } from 'src/composables/useI18n';

const ONE_SECOND = 1000;
const ONE_MINUTE = ONE_SECOND * 60;
const ONE_HOUR = ONE_MINUTE * 60;
const ONE_DAY = ONE_HOUR * 24;
const ONE_MONTH = ONE_DAY * 30;
const ONE_YEAR = ONE_MONTH * 12;

// get a relative time string
// examples:
// now
// (in 5 seconds)
// this minute
// in 1 min.
// 1 min. ago
// in 2 hr.
// 2 hr. ago
// tomorrow
// yesterday
// in 2 days
// 2 days ago
export function toLocaleRelativeTimeString(
  date: Date,
  locale: Locale,
  options: Intl.RelativeTimeFormatOptions | undefined = {
    numeric: 'auto',
    style: 'short',
  },
  secondsPrecision: boolean | undefined = false,
) {
  const rtf = new Intl.RelativeTimeFormat(locale, options);
  const diff = new Date().getTime() - date.getTime();
  const interval = getRelativeTimeInterval(date, secondsPrecision);

  const diffDivisor = Math.round(diff / interval);

  switch (interval) {
    case ONE_SECOND:
      return rtf.format(-diffDivisor, 'second');
    case ONE_MINUTE:
      return rtf.format(-diffDivisor, 'minute');
    case ONE_HOUR:
      return rtf.format(-diffDivisor, 'hour');
    case ONE_DAY:
      return rtf.format(-diffDivisor, 'day');
    case ONE_MONTH:
      return rtf.format(-diffDivisor, 'month');
    case ONE_YEAR:
      return rtf.format(-diffDivisor, 'year');
    default:
      throw new Error('Invalid interval');
  }
}

export function getRelativeTimeInterval(
  date: Date,
  secondsPrecision: boolean | undefined = false,
) {
  const diff = new Date().getTime() - date.getTime();

  if (secondsPrecision && Math.abs(diff) < ONE_MINUTE) {
    return ONE_SECOND;
  }
  if (Math.abs(diff) < ONE_HOUR) {
    return ONE_MINUTE;
  }
  if (Math.abs(diff) < ONE_DAY) {
    return ONE_HOUR;
  }
  if (Math.abs(diff) < ONE_MONTH) {
    return ONE_DAY;
  }
  if (Math.abs(diff) < ONE_YEAR) {
    return ONE_MONTH;
  }
  return ONE_YEAR;
}

// 2024-09-26T19:07:05.532Z -> 2024-09-26T21:07:05 (in UTC+2)
export function getFileNameDateTime(input?: Date | string) {
  const date = input ? new Date(input) : new Date();
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${getLocalDateTime(date)}:${seconds}`;
}

export function getLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// value for a datetime-local input, which reads it as local time
// 2024-09-26T19:07:05.532Z -> 2024-09-26T21:07 (in UTC+2)
export function getLocalDateTime(input: Date | string) {
  const date = new Date(input);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${getLocalDate(date)}T${hours}:${minutes}`;
}

// The database refuses dates outside of this range. The navigation limits don't
// prevent that a q-date opens in a month outside of them, the options do.
export const DATE_PICKER_RANGE = {
  navigationMinYearMonth: '1900/01',
  navigationMaxYearMonth: '2100/12',
  options: (date: string) => {
    const year = parseInt(date);
    return year >= 1900 && year <= 2100;
  },
};
