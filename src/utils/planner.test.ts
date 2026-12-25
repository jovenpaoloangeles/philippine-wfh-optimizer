import { describe, expect, it } from 'vitest';
import { getHolidaysBetween } from './philippineHolidays';
import { createPlan, planEnd, suggestBreaks, toIso } from './planner';
import type { Mark, Plan, PlanInput } from './types';

const input = (overrides: Partial<PlanInput> = {}): PlanInput => {
  const start = overrides.start ?? new Date(2026, 11, 25);
  const end = overrides.end ?? planEnd(start, 3);
  return {
    start,
    end,
    wfhPerWeek: 2,
    leaves: 5,
    monthCap: null,
    goal: 'longest',
    restDays: [0, 6],
    officeDays: [],
    requiredWfhDays: [],
    requiredWfhCounts: true,
    holidays: getHolidaysBetween(start, end),
    marks: {},
    ...overrides,
  };
};
const datesWith = (plan: Plan, status: string) => plan.days.filter(d => d.status === status).map(d => d.iso);
const weekOf = (date: Date) => Math.floor((date.getTime() / 864e5 + 3.5) / 7);

/** Checks every constraint independently of how the planner works. */
const expectValid = (plan: Plan, i: PlanInput) => {
  const wfh = new Map<number, number>();
  const months = new Map<string, number>();
  for (const day of plan.days) {
    const weekday = day.date.getDay();
    if (day.status === 'wfh') {
      wfh.set(weekOf(day.date), (wfh.get(weekOf(day.date)) ?? 0) + 1);
      if (!day.mark) expect(i.officeDays).not.toContain(weekday);
    }
    if (day.status === 'leave') months.set(day.iso.slice(0, 7), (months.get(day.iso.slice(0, 7)) ?? 0) + 1);
    if (day.status === 'wfh' || day.status === 'leave') expect(i.restDays).not.toContain(weekday);
  }
  expect(Math.max(0, ...wfh.values())).toBeLessThanOrEqual(i.wfhPerWeek);
  if (i.monthCap !== null) expect(Math.max(0, ...months.values())).toBeLessThanOrEqual(i.monthCap);
  expect(plan.leavesUsed).toBeLessThanOrEqual(i.leaves);
};

describe('createPlan', () => {
  it('counts WFH as out of the office', () => {
    const plan = createPlan(input({ leaves: 0, wfhPerWeek: 5 }));
    expect(plan.onSite).toBe(0);
    expect(plan.longestBreak).toBe(plan.days.length);
  });

  it('sees holidays on both sides of New Year', () => {
    const plan = createPlan(input());
    expect(plan.days.find(d => d.iso === '2027-01-01')?.status).toBe('holiday');
  });

  it('finds the longest possible break (checked by brute force)', () => {
    const start = new Date(2026, 11, 21);
    const end = new Date(2027, 0, 10);
    for (const wfhPerWeek of [0, 1, 2]) {
      for (const leaves of [0, 1, 3]) {
        for (const monthCap of [null, 1]) {
          const i = input({ start, end, wfhPerWeek, leaves, monthCap });
          expect(createPlan(i).longestBreak, JSON.stringify({ wfhPerWeek, leaves, monthCap })).toBe(bruteForceLongest(i));
        }
      }
    }
  });

  it('respects every limit for all goals', () => {
    for (const goal of ['longest', 'long-weekends', 'balanced'] as const) {
      for (const monthCap of [null, 2]) {
        for (const officeDays of [[], [1, 3]]) {
          const i = input({ goal, monthCap, officeDays, leaves: 9, end: planEnd(new Date(2026, 11, 25), 12) });
          const plan = createPlan(i);
          expectValid(plan, i);
          expect(plan.leavesUsed).toBe(9);
        }
      }
    }
  });

  it('never leaves a usable WFH day or leave credit unused', () => {
    for (const goal of ['longest', 'long-weekends', 'balanced'] as const) {
      const i = input({ goal, end: planEnd(new Date(2026, 11, 25), 12) });
      const plan = createPlan(i);
      const weeks = new Map<number, { wfh: number; office: number }>();
      for (const day of plan.days) {
        const week = weeks.get(weekOf(day.date)) ?? { wfh: 0, office: 0 };
        if (day.status === 'wfh') week.wfh++;
        if (day.status === 'office') week.office++;
        weeks.set(weekOf(day.date), week);
      }
      expect(plan.leavesRemaining).toBe(0);
      for (const { wfh, office } of weeks.values()) expect(office === 0 || wfh === i.wfhPerWeek, goal).toBe(true);
    }
  });

  it('makes at least as many long weekends as the longest-break goal', () => {
    const longBreaks = (plan: Plan) => plan.breaks.filter(b => b.length >= 4).length;
    const end = planEnd(new Date(2026, 11, 25), 12);
    expect(longBreaks(createPlan(input({ goal: 'long-weekends', wfhPerWeek: 0, end })))).toBeGreaterThan(
      longBreaks(createPlan(input({ goal: 'longest', wfhPerWeek: 0, end })))
    );
  });

  it('spreads leaves over the months when balanced', () => {
    const start = new Date(2027, 0, 1);
    const plan = createPlan(input({ start, end: planEnd(start, 12), leaves: 12, goal: 'balanced' }));
    expect(new Set(datesWith(plan, 'leave').map(d => d.slice(0, 7))).size).toBe(12);
  });

  it('counts pinned days against the weekly WFH limit and the leave credits', () => {
    const marks: Record<string, Mark> = {
      '2027-01-04': 'wfh',
      '2027-01-05': 'wfh',
      '2027-01-12': 'leave',
      '2027-01-13': 'half',
    };
    const i = input({ marks, leaves: 3 });
    const plan = createPlan(i);
    expectValid(plan, i);
    expect(datesWith(plan, 'wfh').filter(d => d >= '2027-01-04' && d <= '2027-01-10')).toEqual(['2027-01-04', '2027-01-05']);
    expect(plan.leavesUsed).toBe(2.5);
    expect(plan.leavesRemaining).toBe(0.5);
  });

  it('never moves a day the user must be on site, even a holiday', () => {
    const plan = createPlan(input({ marks: { '2027-01-01': 'office', '2027-01-04': 'office' } }));
    expect(datesWith(plan, 'office')).toEqual(expect.arrayContaining(['2027-01-01', '2027-01-04']));
  });

  it('keeps required WFH days, inside or on top of the weekly limit', () => {
    const start = new Date(2027, 0, 11); // Two plain work weeks without holidays.
    const base = { start, end: new Date(2027, 0, 24), leaves: 0, requiredWfhDays: [5] };
    const within = datesWith(createPlan(input(base)), 'wfh');
    expect(within).toEqual(expect.arrayContaining(['2027-01-15', '2027-01-22']));
    expect(within).toHaveLength(4);
    expect(datesWith(createPlan(input({ ...base, requiredWfhCounts: false })), 'wfh')).toHaveLength(6);

    const lifted = createPlan(input({ ...base, wfhPerWeek: 0, marks: { '2027-01-22': 'free' } }));
    expect(datesWith(lifted, 'wfh')).toEqual(['2027-01-15']);
    const onLeave = createPlan(input({ ...base, leaves: 1, marks: { '2027-01-15': 'leave' } }));
    expect(datesWith(onLeave, 'leave')).toEqual(['2027-01-15']);
  });

  it('supports other rest days', () => {
    const plan = createPlan(input({ restDays: [2, 3] }));
    expect(plan.days.filter(d => [2, 3].includes(d.date.getDay())).every(d => ['rest', 'holiday'].includes(d.status))).toBe(true);
  });

  it('plans a full year quickly', () => {
    const began = performance.now();
    createPlan(input({ leaves: 30, monthCap: 5, end: planEnd(new Date(2026, 11, 25), 12) }));
    expect(performance.now() - began).toBeLessThan(1500);
  });
});

describe('suggestBreaks', () => {
  it('suggests separate, affordable breaks that include a holiday', () => {
    const breaks = suggestBreaks(input({ end: planEnd(new Date(2026, 11, 25), 12) }));
    expect(breaks.length).toBeGreaterThan(3);
    for (const b of breaks) {
      expect(b.length).toBeGreaterThanOrEqual(4);
      expect(b.leaveDates.length).toBeLessThanOrEqual(5);
      expect(b.holidays.length).toBeGreaterThan(0);
      expect(breaks.filter(o => o.start <= b.end && o.end >= b.start)).toHaveLength(1);
    }
  });

  it('delivers the promised break once its days are pinned', () => {
    const [best] = suggestBreaks(input());
    const marks: Record<string, Mark> = {};
    best.leaveDates.forEach(d => (marks[toIso(d)] = 'leave'));
    best.wfhDates.forEach(d => (marks[toIso(d)] = 'wfh'));
    const i = input({ marks });
    const plan = createPlan(i);
    expectValid(plan, i);
    expect(plan.breaks.some(b => b.start <= best.start && b.end >= best.end)).toBe(true);
  });
});

describe('suggestBreaks and rest days', () => {
  it('ignores holidays that fall on a rest day', () => {
    const start = new Date(2027, 1, 1); // Chinese New Year 2027 is a Saturday.
    expect(suggestBreaks(input({ start, end: new Date(2027, 1, 28) }))).toEqual([]);
  });
});

describe('planEnd', () => {
  it('covers whole months, including short ones', () => {
    expect(toIso(planEnd(new Date(2026, 11, 25), 3))).toBe('2027-03-24');
    expect(toIso(planEnd(new Date(2027, 0, 31), 1))).toBe('2027-02-27');
    expect(toIso(planEnd(new Date(2027, 0, 1), 12))).toBe('2027-12-31');
  });
});

/** Tries every WFH/leave split of every window. Slow, but obviously correct. */
function bruteForceLongest(i: PlanInput): number {
  const holidays = new Set(i.holidays.map(h => toIso(h.date)));
  const days: Date[] = [];
  for (let d = i.start; d <= i.end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(d);
  const isWork = (d: Date) => !i.restDays.includes(d.getDay()) && !holidays.has(toIso(d));
  const feasible = (work: Date[]) => {
    for (let mask = 0; mask < 1 << work.length; mask++) {
      const leave = work.filter((_, b) => mask & (1 << b));
      if (leave.length > i.leaves) continue;
      const wfh = new Map<number, number>();
      work.filter((_, b) => !(mask & (1 << b))).forEach(d => wfh.set(weekOf(d), (wfh.get(weekOf(d)) ?? 0) + 1));
      if ([...wfh.values()].some(n => n > i.wfhPerWeek)) continue;
      const months = new Map<number, number>();
      leave.forEach(d => months.set(d.getMonth(), (months.get(d.getMonth()) ?? 0) + 1));
      if (i.monthCap !== null && [...months.values()].some(n => n > i.monthCap!)) continue;
      return true;
    }
    return false;
  };
  let best = 0;
  for (let s = 0; s < days.length; s++) {
    for (let e = s; e < days.length; e++) {
      const work = days.slice(s, e + 1).filter(isWork);
      if (e - s + 1 > best && work.length <= 12 && feasible(work)) best = e - s + 1;
    }
  }
  return best;
}
