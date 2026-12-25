export interface Holiday {
  date: Date;
  name: string;
  /** Special non-working day (true) or regular holiday (false). */
  isSpecial: boolean;
  /** The date is an estimate that no proclamation has confirmed yet. */
  tentative?: boolean;
  /** Set for holidays that apply to a single city. */
  local?: boolean;
}

/**
 * What the user has pinned on a specific date. A mark always beats the optimizer.
 * 'free' lifts required WFH from one date, so the optimizer decides again.
 */
export type Mark = 'holiday' | 'wfh' | 'leave' | 'half' | 'office' | 'free';

export type Goal = 'longest' | 'long-weekends' | 'balanced';

export type DayStatus = 'rest' | 'holiday' | 'leave' | 'wfh' | 'office';

export interface PlanInput {
  start: Date;
  /** Inclusive. */
  end: Date;
  wfhPerWeek: number;
  /** Leave credits, in steps of 0.5. */
  leaves: number;
  /** Maximum leaves in one calendar month; null for no limit. */
  monthCap: number | null;
  goal: Goal;
  /** Weekday numbers (0 = Sunday) that are not workdays. */
  restDays: number[];
  /** Weekday numbers on which WFH is not allowed. Leave still is. */
  officeDays: number[];
  /** Weekday numbers on which the company requires WFH. */
  requiredWfhDays: number[];
  /** Whether required WFH uses up the weekly allowance. */
  requiredWfhCounts: boolean;
  holidays: Holiday[];
  /** Keyed by yyyy-MM-dd. */
  marks: Record<string, Mark>;
}

export interface PlanDay {
  date: Date;
  iso: string;
  status: DayStatus;
  holiday?: Holiday;
  /** True when the user pinned this day. */
  mark?: Mark;
}

/** A run of consecutive out-of-office days. */
export interface Break {
  start: Date;
  end: Date;
  length: number;
  leaveDates: Date[];
  wfhDates: Date[];
  holidays: Holiday[];
}

export interface Plan {
  start: Date;
  end: Date;
  days: PlanDay[];
  breaks: Break[];
  /** Longest run of out-of-office days: rest days, holidays, leave and WFH. */
  longestBreak: number;
  /** Longest run without any WFH day in it. */
  longestFullyOff: number;
  outOfOffice: number;
  onSite: number;
  leavesUsed: number;
  leavesRemaining: number;
  wfhUsed: number;
}
