import type { PlanDay } from '@/utils/types';

/** Background of a day, shared by the month view, the overview and the legend. */
export const DAY_STYLES = {
  regular: 'bg-red-200 text-red-950 dark:bg-red-900 dark:text-red-50',
  special: 'bg-amber-200 text-amber-950 dark:bg-amber-800 dark:text-amber-50',
  leave: 'bg-emerald-200 text-emerald-950 dark:bg-emerald-800 dark:text-emerald-50',
  wfh: 'bg-blue-200 text-blue-950 dark:bg-blue-900 dark:text-blue-50',
  rest: 'bg-muted text-muted-foreground',
  office: 'bg-card text-foreground',
};

export const dayStyle = (day: Pick<PlanDay, 'status' | 'holiday'>): string =>
  day.status === 'holiday'
    ? DAY_STYLES[day.holiday && !day.holiday.isSpecial ? 'regular' : 'special']
    : DAY_STYLES[day.status];

export const PINNED_STYLE = 'ring-2 ring-inset ring-foreground/60';
