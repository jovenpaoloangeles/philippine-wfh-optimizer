import { addMonths, isValid, parseISO, startOfDay } from 'date-fns';
import { getHolidaysBetween, isLocation } from './philippineHolidays';
import { planEnd, toIso } from './planner';
import type { Goal, Mark, PlanInput } from './types';

export const MAX_LEAVES = 30;
export const MAX_WFH_PER_WEEK = 5;
export const MAX_MONTHS = 12;
export const MIN_START = '2025-01-01';
export const MAX_START = '2030-12-31';

/** Everything the user can change. Saved in the browser and in share links. */
export interface PlannerConfig {
  wfhPerWeek: number;
  leaves: number;
  /** yyyy-MM-dd, or null to always start from today. */
  start: string | null;
  months: number;
  monthCap: number | null;
  goal: Goal;
  restDays: number[];
  officeDays: number[];
  requiredWfhDays: number[];
  requiredWfhCounts: boolean;
  location: string;
  marks: Record<string, Mark>;
}

export const DEFAULT_CONFIG: PlannerConfig = {
  wfhPerWeek: 2,
  leaves: 5,
  start: null,
  months: 3,
  monthCap: null,
  goal: 'longest',
  restDays: [0, 6],
  officeDays: [],
  requiredWfhDays: [],
  requiredWfhCounts: true,
  location: '',
  marks: {},
};

const GOALS: Goal[] = ['longest', 'long-weekends', 'balanced'];
const MARK_KEYS: Record<Mark, string> = {
  holiday: 'h',
  wfh: 'w',
  leave: 'l',
  half: 'x',
  office: 'o',
  free: 'n',
};

export const isPlanDate = (iso: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) && isValid(parseISO(iso));

export const isStartDate = (iso: string): boolean =>
  isPlanDate(iso) && iso >= MIN_START && iso <= MAX_START;

export const toPlanInput = (config: PlannerConfig, today: Date): PlanInput => {
  const start = startOfDay(config.start ? parseISO(config.start) : today);
  const end = planEnd(start, config.months);
  return {
    start,
    end,
    wfhPerWeek: config.wfhPerWeek,
    leaves: config.leaves,
    monthCap: config.monthCap,
    goal: config.goal,
    restDays: config.restDays,
    officeDays: config.officeDays,
    requiredWfhDays: config.requiredWfhDays,
    requiredWfhCounts: config.requiredWfhCounts,
    holidays: getHolidaysBetween(start, end, config.location),
    marks: config.marks,
  };
};

export const encodeConfig = (config: PlannerConfig): URLSearchParams => {
  const params = new URLSearchParams({
    wfh: String(config.wfhPerWeek),
    leaves: String(config.leaves),
    months: String(config.months),
    goal: config.goal,
    rest: config.restDays.join(''),
  });
  if (config.start) params.set('start', config.start);
  if (config.monthCap !== null) params.set('cap', String(config.monthCap));
  if (config.officeDays.length) params.set('office', config.officeDays.join(''));
  if (config.requiredWfhDays.length) params.set('req', config.requiredWfhDays.join(''));
  if (!config.requiredWfhCounts) params.set('reqextra', '1');
  if (config.location) params.set('loc', config.location);
  for (const [mark, key] of Object.entries(MARK_KEYS)) {
    const dates = Object.keys(config.marks).filter(iso => config.marks[iso] === mark).sort();
    if (dates.length) params.set(key, dates.map(iso => iso.replace(/-/g, '')).join('.'));
  }
  return params;
};

const number = (raw: string | null, min: number, max: number, step = 1): number | undefined => {
  if (raw === null || raw.trim() === '') return undefined;
  const value = Number(raw);
  return value >= min && value <= max && Number.isInteger(value / step) ? value : undefined;
};

const weekdays = (raw: string | null): number[] | undefined =>
  raw !== null && /^[0-6]*$/.test(raw) ? [...new Set([...raw].map(Number))].sort() : undefined;

/** Reads a saved or shared config. Anything missing or invalid falls back to the default. */
export const decodeConfig = (params: URLSearchParams, today = new Date()): PlannerConfig | null => {
  const known = ['wfh', 'leaves', 'months', 'goal', 'start', 'month', 'year', 'loc', ...Object.values(MARK_KEYS)];
  if (!known.some(key => params.has(key))) return null;

  const marks: Record<string, Mark> = {};
  for (const [mark, key] of Object.entries(MARK_KEYS) as [Mark, string][]) {
    for (const raw of (params.get(key) ?? '').split('.')) {
      const iso = raw.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
      if (isPlanDate(iso)) marks[iso] = mark;
    }
  }

  let start = params.get('start');
  // Links made before start dates existed carried a month and a year instead.
  const month = number(params.get('month'), 0, 11);
  const year = number(params.get('year'), 2025, 2030);
  if (!start && month !== undefined && year !== undefined) {
    const first = new Date(year, month, 1);
    if (first > today && first <= addMonths(today, 48)) start = toIso(first);
  }

  const goal = params.get('goal') as Goal;
  const location = params.get('loc') ?? '';
  return {
    wfhPerWeek: number(params.get('wfh'), 0, MAX_WFH_PER_WEEK) ?? DEFAULT_CONFIG.wfhPerWeek,
    leaves: number(params.get('leaves'), 0, MAX_LEAVES, 0.5) ?? DEFAULT_CONFIG.leaves,
    months: number(params.get('months'), 1, MAX_MONTHS) ?? DEFAULT_CONFIG.months,
    monthCap: number(params.get('cap'), 1, MAX_LEAVES) ?? null,
    start: start && isStartDate(start) ? start : null,
    goal: GOALS.includes(goal) ? goal : DEFAULT_CONFIG.goal,
    restDays: weekdays(params.get('rest')) ?? DEFAULT_CONFIG.restDays,
    officeDays: weekdays(params.get('office')) ?? [],
    requiredWfhDays: weekdays(params.get('req')) ?? [],
    requiredWfhCounts: params.get('reqextra') !== '1',
    location: isLocation(location) ? location : '',
    marks,
  };
};

/** A shared plan always carries its start date, so it looks the same tomorrow. */
export const shareUrl = (config: PlannerConfig, today: Date): string => {
  const params = encodeConfig({ ...config, start: config.start ?? toIso(today) });
  return `${window.location.origin}${window.location.pathname}?${params}`;
};

const STORAGE_KEY = 'wfh-planner';

export const loadConfig = (): PlannerConfig | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? decodeConfig(new URLSearchParams(saved)) : null;
  } catch {
    return null;
  }
};

export const saveConfig = (config: PlannerConfig) => {
  try {
    localStorage.setItem(STORAGE_KEY, encodeConfig(config).toString());
  } catch {
    // Private browsing or a full disk: the planner still works, it just won't remember.
  }
};
