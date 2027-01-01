import { format } from 'date-fns';
import { DEFAULT_LOCALE, INDIA_TIMEZONE } from './locale.js';

export const dateFormat = (date: Date | string): string => {
  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    timeZone: INDIA_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date));
};
