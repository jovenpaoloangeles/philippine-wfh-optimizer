import { describe, expect, it } from 'vitest';
import { generateICS } from './calendarExport';
import { DEFAULT_CONFIG, decodeConfig, encodeConfig, toPlanInput, type PlannerConfig } from './config';
import { getHolidayDescription } from './holidayDescriptions';
import { getHolidaysBetween, getPhilippineHolidays } from './philippineHolidays';
import { createPlan, toIso } from './planner';

const find = (year: number, name: string) => getPhilippineHolidays(year).find(h => h.name === name);

describe('holidays', () => {
  it('matches Proclamation 1427 for 2027', () => {
    const fixed = getPhilippineHolidays(2027).filter(h => !h.tentative).map(h => toIso(h.date).slice(5));
    expect(fixed).toEqual([
      '01-01', '02-06', '03-25', '03-26', '03-27', '04-09', '05-01', '06-12', '08-21', '08-30',
      '11-01', '11-02', '11-30', '12-08', '12-24', '12-25', '12-30', '12-31',
    ]);
  });

  it('has the proclaimed movable dates of 2025 and 2026', () => {
    expect(toIso(find(2025, 'Chinese New Year')!.date)).toBe('2025-01-29');
    expect(toIso(find(2025, "Eid'l Adha")!.date)).toBe('2025-06-06');
    expect(toIso(find(2026, "Eid'l Fitr")!.date)).toBe('2026-03-20');
    expect(toIso(find(2026, "Eid'l Adha")!.date)).toBe('2026-05-27');
    expect(toIso(find(2026, 'Good Friday')!.date)).toBe('2026-04-03');
  });

  it('treats EDSA day as a working day', () => {
    for (const year of [2025, 2026, 2027]) {
      expect(getPhilippineHolidays(year).some(h => toIso(h.date).endsWith('02-25'))).toBe(false);
    }
  });

  it('marks unproclaimed dates as tentative', () => {
    expect(find(2027, "Eid'l Fitr")?.tentative).toBe(true);
    expect(find(2028, 'Chinese New Year')?.tentative).toBe(true);
    expect(find(2028, 'Christmas Day')?.tentative).toBeUndefined();
  });

  it('adds local holidays only for the chosen place', () => {
    const range = [new Date(2027, 0, 1), new Date(2027, 11, 31)] as const;
    expect(getHolidaysBetween(...range).some(h => h.local)).toBe(false);
    expect(getHolidaysBetween(...range, 'quezon-city').filter(h => h.local).map(h => toIso(h.date))).toEqual(['2027-08-19']);
  });

  it('describes every national holiday', () => {
    for (const year of [2025, 2026]) {
      for (const h of getPhilippineHolidays(year)) expect(getHolidayDescription(h.name), h.name).not.toBeNull();
    }
  });
});

describe('saved and shared config', () => {
  const config: PlannerConfig = {
    wfhPerWeek: 3,
    leaves: 7.5,
    start: '2027-01-15',
    months: 12,
    monthCap: 4,
    goal: 'balanced',
    restDays: [5, 6],
    officeDays: [1],
    requiredWfhDays: [5],
    requiredWfhCounts: false,
    location: 'quezon-city',
    marks: { '2027-02-01': 'leave', '2027-02-02': 'half', '2027-02-03': 'office', '2027-02-04': 'wfh', '2027-02-05': 'holiday', '2027-02-12': 'free' },
  };

  it('survives a round trip', () => {
    expect(decodeConfig(encodeConfig(config))).toEqual(config);
    expect(decodeConfig(encodeConfig(DEFAULT_CONFIG))).toEqual(DEFAULT_CONFIG);
  });

  it('ignores invalid values', () => {
    const bad = new URLSearchParams('wfh=99&leaves=&months=x&start=2027-13-40&goal=hack&rest=89&loc=mars&l=20271340.junk');
    expect(decodeConfig(bad)).toEqual(DEFAULT_CONFIG);
    expect(decodeConfig(new URLSearchParams('utm_source=x'))).toBeNull();
  });

  it('still opens links from the old version', () => {
    const old = decodeConfig(new URLSearchParams('wfh=1&leaves=4&month=5&year=2027'), new Date(2026, 11, 25));
    expect(old).toMatchObject({ wfhPerWeek: 1, leaves: 4, start: '2027-06-01' });
  });
});

describe('calendar export', () => {
  it('writes all-day events with the required fields', () => {
    const plan = createPlan(toPlanInput({ ...DEFAULT_CONFIG, start: '2026-12-25', months: 1 }, new Date()));
    const ics = generateICS(plan.days, 'Plan', new Date(Date.UTC(2026, 11, 25)));
    expect(ics).toContain(
      ['BEGIN:VEVENT', 'UID:holiday-2026-12-31@ph-wfh-optimizer', 'DTSTAMP:20261225T000000Z', 'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101'].join('\r\n')
    );
    expect(ics.match(/DTSTAMP/g)?.length).toBe(ics.match(/BEGIN:VEVENT/g)?.length);
  });
});
