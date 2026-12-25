import type { Holiday } from './types';

/*
 * Sources
 *   2025: Proclamations 727 (list), 839 (Eid'l Fitr), 878 (elections), 911 (Eid'l Adha)
 *   2026: Proclamations 1006 (list), 1189 (Eid'l Fitr), 1264 (Eid'l Adha)
 *   2027: Proclamation 1427 (list); the Eid dates are proclaimed separately
 *
 * EDSA People Power Anniversary (Feb 25) is a special WORKING day in all three
 * years, so it is deliberately not listed.
 */

/** Years whose holiday list has been proclaimed. Later years are estimates. */
const PROCLAIMED_YEARS = [2025, 2026, 2027];

export const isEstimatedYear = (year: number): boolean => !PROCLAIMED_YEARS.includes(year);

/** [month, day] by year. */
const CHINESE_NEW_YEAR: Record<number, [number, number]> = {
  2025: [1, 29], 2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23],
};
const EIDL_FITR: Record<number, [number, number]> = {
  2025: [4, 1], 2026: [3, 20], 2027: [3, 9], 2028: [2, 26], 2029: [2, 14], 2030: [2, 4], 2031: [1, 24],
};
const EIDL_ADHA: Record<number, [number, number]> = {
  2025: [6, 6], 2026: [5, 27], 2027: [5, 16], 2028: [5, 5], 2029: [4, 24], 2030: [4, 13], 2031: [4, 2],
};
/** Years whose Eid dates have been proclaimed. */
const PROCLAIMED_EID = [2025, 2026];

/** Easter Sunday, by the anonymous Gregorian algorithm. */
const easterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
};

const lastMondayOfAugust = (year: number): Date => {
  const last = new Date(year, 7, 31);
  return new Date(year, 7, 31 - ((last.getDay() + 6) % 7));
};

export const getPhilippineHolidays = (year: number): Holiday[] => {
  const estimated = isEstimatedYear(year);
  const easter = easterSunday(year);
  const beforeEaster = (days: number) => new Date(year, easter.getMonth(), easter.getDate() - days);

  const make = (isSpecial: boolean, tentative = estimated) => (name: string, date: Date): Holiday =>
    tentative ? { name, date, isSpecial, tentative } : { name, date, isSpecial };
  const on = (month: number, day: number) => new Date(year, month - 1, day);

  // Regular holidays and the yearly special days are set by law; only the
  // additional ones and the movable ones depend on each year's proclamation.
  const regular = make(false, false);
  const special = make(true, false);
  const additional = make(true);
  const eid = make(false, !PROCLAIMED_EID.includes(year));

  const list = [
    regular("New Year's Day", on(1, 1)),
    regular('Maundy Thursday', beforeEaster(3)),
    regular('Good Friday', beforeEaster(2)),
    regular('Araw ng Kagitingan', on(4, 9)),
    regular('Labor Day', on(5, 1)),
    regular('Independence Day', on(6, 12)),
    regular('National Heroes Day', lastMondayOfAugust(year)),
    regular('Bonifacio Day', on(11, 30)),
    regular('Christmas Day', on(12, 25)),
    regular('Rizal Day', on(12, 30)),
    special('Ninoy Aquino Day', on(8, 21)),
    special("All Saints' Day", on(11, 1)),
    special('Feast of the Immaculate Conception of Mary', on(12, 8)),
    special("New Year's Eve", on(12, 31)),
    additional('Black Saturday', beforeEaster(1)),
    additional('Christmas Eve', on(12, 24)),
  ];
  if (CHINESE_NEW_YEAR[year]) list.push(additional('Chinese New Year', on(...CHINESE_NEW_YEAR[year])));
  if (EIDL_FITR[year]) list.push(eid("Eid'l Fitr", on(...EIDL_FITR[year])));
  if (EIDL_ADHA[year]) list.push(eid("Eid'l Adha", on(...EIDL_ADHA[year])));

  if (year === 2025) {
    list.push(special('Election Day', on(5, 12)), special("All Saints' Day Eve", on(10, 31)));
  } else {
    list.push(additional("All Souls' Day", on(11, 2)));
  }
  return list.sort((a, b) => a.date.getTime() - b.date.getTime());
};

interface LocalHoliday {
  name: string;
  month: number;
  day: number;
  /** Declared year by year instead of fixed by law, so it may not happen. */
  yearly?: boolean;
}

export interface Location {
  id: string;
  name: string;
  holidays: LocalHoliday[];
}

const QUEZON_DAY: LocalHoliday = { name: 'Quezon Day', month: 8, day: 19 }; // RA 6741
const CEBU_PROVINCE: LocalHoliday = { name: 'Cebu Provincial Charter Day', month: 8, day: 6 }; // RA 8952

export const LOCATIONS: Location[] = [
  { id: 'aurora', name: 'Aurora', holidays: [QUEZON_DAY] },
  { id: 'baguio', name: 'Baguio City', holidays: [{ name: 'Baguio Charter Day', month: 9, day: 1 }] }, // RA 6710
  {
    id: 'cebu-city',
    name: 'Cebu City',
    holidays: [{ name: 'Cebu City Charter Day', month: 2, day: 24 }, CEBU_PROVINCE], // RA 7287
  },
  { id: 'cebu', name: 'Cebu Province', holidays: [CEBU_PROVINCE] },
  { id: 'davao', name: 'Davao City', holidays: [{ name: 'Araw ng Dabaw', month: 3, day: 16, yearly: true }] },
  { id: 'iloilo', name: 'Iloilo City', holidays: [{ name: 'Iloilo City Charter Day', month: 8, day: 25, yearly: true }] },
  { id: 'manila', name: 'Manila', holidays: [{ name: 'Araw ng Maynila', month: 6, day: 24, yearly: true }] },
  { id: 'pasay', name: 'Pasay City', holidays: [{ name: 'Pasay Day', month: 12, day: 2, yearly: true }] },
  { id: 'pasig', name: 'Pasig City', holidays: [{ name: 'Araw ng Pasig', month: 7, day: 2 }] }, // RA 12062
  { id: 'quezon-city', name: 'Quezon City', holidays: [QUEZON_DAY] },
  { id: 'quezon', name: 'Quezon Province', holidays: [QUEZON_DAY] },
];

export const isLocation = (id: string): boolean => LOCATIONS.some(l => l.id === id);

/** National holidays plus those of one location, for every year the range touches. */
export const getHolidaysBetween = (start: Date, end: Date, location = ''): Holiday[] => {
  const local = LOCATIONS.find(l => l.id === location)?.holidays ?? [];
  const result: Holiday[] = [];
  for (let year = start.getFullYear(); year <= end.getFullYear(); year++) {
    // National holidays go last so they win when both fall on the same day.
    for (const { name, month, day, yearly } of local) {
      const holiday: Holiday = { name, date: new Date(year, month - 1, day), isSpecial: true, local: true };
      result.push(yearly ? { ...holiday, tentative: true } : holiday);
    }
    result.push(...getPhilippineHolidays(year));
  }
  return result.filter(h => h.date >= start && h.date <= end);
};
