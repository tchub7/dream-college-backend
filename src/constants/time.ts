const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export const TIME = {
  // Seconds
  SECOND,
  SECONDS: (value: number) => value * SECOND,

  // Minutes
  HALF_MINUTE: 30 * SECOND,
  MINUTE,
  MINUTES: (value: number) => value * MINUTE,

  FIVE_MINUTES: 5 * MINUTE,
  TEN_MINUTES: 10 * MINUTE,
  FIFTEEN_MINUTES: 15 * MINUTE,
  THIRTY_MINUTES: 30 * MINUTE,

  // Hours
  HOUR,
  HOURS: (value: number) => value * HOUR,

  SIX_HOURS: 6 * HOUR,
  TWELVE_HOURS: 12 * HOUR,

  // Days
  DAY,
  DAYS: (value: number) => value * DAY,

  WEEK,
  WEEKS: (value: number) => value * WEEK,
} as const;
