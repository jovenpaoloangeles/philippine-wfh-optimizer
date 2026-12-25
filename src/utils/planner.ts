import { addDays, addMonths, eachDayOfInterval, format, getDay, startOfWeek } from 'date-fns';
import type { Break, DayStatus, Holiday, Plan, PlanDay, PlanInput } from './types';

/*
 * The planner maximizes OUT-OF-OFFICE time. A WFH day counts exactly like a
 * leave day; it is just paid for from a weekly allowance instead of from leave
 * credits. Because unused WFH days expire every week, they are always spent
 * first and leave credits only cover what WFH cannot.
 */

export const toIso = (date: Date): string => format(date, 'yyyy-MM-dd');

interface Day {
  date: Date;
  iso: string;
  /** Out of the office whatever the optimizer decides. */
  fixed: boolean;
  /** The optimizer may turn this workday into WFH or leave. */
  free: boolean;
  canWfh: boolean;
  status: DayStatus;
  holiday?: Holiday;
  mark?: PlanInput['marks'][string];
  /** Months since the first month of the plan. */
  month: number;
  week: number;
}

interface Model {
  days: Day[];
  /** Index of the first day of each Monday-to-Sunday week, plus the end. */
  weekStart: number[];
  /** WFH days left in each week after the ones the user pinned. */
  slots: number[];
  /** Whole leave credits the optimizer may still spend. */
  leaves: number;
  /** Leaves still allowed in each month. */
  monthRoom: number[];
}

const buildModel = (input: PlanInput): Model => {
  const holidays = new Map(input.holidays.map(h => [toIso(h.date), h]));
  const firstMonth = input.start.getFullYear() * 12 + input.start.getMonth();
  const weekStart: number[] = [];
  const slots: number[] = [];
  const monthRoom: number[] = [];
  let spent = 0;
  let lastWeek = '';

  const days = eachDayOfInterval({ start: input.start, end: input.end }).map((date, index): Day => {
    const iso = toIso(date);
    const weekKey = toIso(startOfWeek(date, { weekStartsOn: 1 }));
    if (weekKey !== lastWeek) {
      lastWeek = weekKey;
      weekStart.push(index);
      slots.push(input.wfhPerWeek);
    }
    const month = date.getFullYear() * 12 + date.getMonth() - firstMonth;
    monthRoom[month] ??= input.monthCap ?? Infinity;

    const mark = input.marks[iso];
    const day: Day = {
      date,
      iso,
      mark,
      month,
      week: weekStart.length - 1,
      holiday: holidays.get(iso),
      fixed: true,
      free: false,
      canWfh: false,
      status: 'office',
    };
    const weekday = getDay(date);
    const required = input.requiredWfhDays.includes(weekday) && mark !== 'free';

    if (mark === 'office') {
      day.fixed = false;
    } else if (day.holiday || mark === 'holiday') {
      day.status = 'holiday';
    } else if (input.restDays.includes(weekday)) {
      day.status = 'rest';
    } else if (mark === 'leave') {
      day.status = 'leave';
      spent += 1;
      monthRoom[month] -= 1;
    } else if (mark === 'half') {
      // Half a day still means going to the office, so it does not extend a break.
      day.fixed = false;
      spent += 0.5;
      monthRoom[month] -= 0.5;
    } else if (mark === 'wfh' || required) {
      day.status = 'wfh';
      if (!required || input.requiredWfhCounts) slots[day.week] -= 1;
    } else {
      day.fixed = false;
      day.free = true;
      day.canWfh = !input.officeDays.includes(weekday);
    }
    return day;
  });
  weekStart.push(days.length);

  return {
    days,
    weekStart,
    slots: slots.map(s => Math.max(0, s)),
    leaves: Math.max(0, Math.floor(input.leaves - spent)),
    monthRoom: monthRoom.map(r => Math.max(0, Math.floor(r))),
  };
};

/** Free days chosen within one week, counted by month (a week touches at most two). */
interface WeekPick {
  /** [first month, second month] days that can only be covered by leave. */
  leaveOnly: [number, number];
  /** [first month, second month] days that WFH can cover too. */
  flexible: [number, number];
}

/**
 * Leaves needed in each month for one week's pick, or null when a month has no
 * room. Leaves go to the earlier month first: nothing later can use its room.
 */
const splitLeaves = (
  pick: WeekPick,
  slots: number,
  room1: number,
  room2: number
): [number, number] | null => {
  const extra = Math.max(0, pick.flexible[0] + pick.flexible[1] - slots);
  const first = Math.min(extra, pick.flexible[0], room1 - pick.leaveOnly[0]);
  if (first < 0) return null;
  const second = extra - first;
  if (second > pick.flexible[1] || pick.leaveOnly[1] + second > room2) return null;
  return [pick.leaveOnly[0] + first, pick.leaveOnly[1] + second];
};

const emptyPick = (): WeekPick => ({ leaveOnly: [0, 0], flexible: [0, 0] });

const addToPick = (pick: WeekPick, day: Day, firstMonth: number) => {
  (day.canWfh ? pick.flexible : pick.leaveOnly)[day.month === firstMonth ? 0 : 1] += 1;
};

/** Calls `visit` for every affordable window of consecutive out-of-office days. */
const forEachWindow = (
  model: Model,
  visit: (start: number, end: number, leaves: number) => void
) => {
  const { days, weekStart, slots, monthRoom } = model;
  for (let start = 0; start < days.length; start++) {
    // Starting right after an out-of-office day is never better than including it.
    if (start > 0 && days[start - 1].fixed) continue;
    const used = monthRoom.map(() => 0);
    let spent = 0;
    let week = -1;
    let firstMonth = 0;
    let pick = emptyPick();
    let current: [number, number] = [0, 0];

    for (let end = start; end < days.length; end++) {
      const day = days[end];
      if (!day.fixed && !day.free) break;
      if (day.week !== week) {
        if (week >= 0) {
          used[firstMonth] += current[0];
          if (current[1]) used[firstMonth + 1] += current[1];
          spent += current[0] + current[1];
        }
        week = day.week;
        firstMonth = days[weekStart[week]].month;
        pick = emptyPick();
        current = [0, 0];
      }
      if (day.free) {
        addToPick(pick, day, firstMonth);
        const split = splitLeaves(
          pick,
          slots[week],
          monthRoom[firstMonth] - used[firstMonth],
          (monthRoom[firstMonth + 1] ?? 0) - (used[firstMonth + 1] ?? 0)
        );
        if (!split || spent + split[0] + split[1] > model.leaves) break;
        current = split;
      }
      visit(start, end, spent + current[0] + current[1]);
    }
  }
};

/**
 * Points per out-of-office day. Far more than all break bonuses of a week, so a
 * nicer pattern of breaks never costs a day out of the office.
 */
const DAY_VALUE = 1000;
/** Extra value of a break of n days. Only decides between equally large plans. */
const BREAK_BONUS = [0, 0, 0, 20, 60, 70, 78, 84, 84];
const MAX_RUN = BREAK_BONUS.length - 1;

/**
 * Exact dynamic program over weeks. Picks the set of free days to be out of the
 * office with the best total value, always including `forced`.
 * Returns, for each day index, whether it is picked.
 */
const pickDays = (model: Model, forced: Set<number>, monthRoom: number[]): Set<number> => {
  const { days, weekStart, slots, leaves } = model;
  const weeks = slots.length;
  const capped = monthRoom.some(r => r < leaves);
  const monthDim = capped ? leaves + 1 : 1;
  const runDim = MAX_RUN + 1;
  const size = (leaves + 1) * runDim * monthDim;

  let value = new Float64Array(size).fill(-Infinity);
  value[0] = 0;
  const cameFrom: Int32Array[] = [];
  const pickedMask: Uint8Array[] = [];
  const freeByWeek: number[][] = [];

  for (let w = 0; w < weeks; w++) {
    const from = weekStart[w];
    const to = weekStart[w + 1];
    const month1 = days[from].month;
    const month2 = days[to - 1].month;
    const newMonth = from > 0 && days[from - 1].month !== month1;
    const free: number[] = [];
    let forcedMask = 0;
    for (let i = from; i < to; i++) {
      if (!days[i].free) continue;
      if (forced.has(i)) forcedMask |= 1 << free.length;
      free.push(i);
    }
    freeByWeek.push(free);

    const next = new Float64Array(size).fill(-Infinity);
    const back = new Int32Array(size).fill(-1);
    const masks = new Uint8Array(size);

    for (let mask = 0; mask < 1 << free.length; mask++) {
      if ((mask & forcedMask) !== forcedMask) continue;
      const pick = emptyPick();
      free.forEach((i, bit) => {
        if (mask & (1 << bit)) addToPick(pick, days[i], month1);
      });

      for (let run = 0; run < runDim; run++) {
        // Walk the week once for this incoming run length.
        let gain = 0;
        let length = run;
        let bit = 0;
        for (let i = from; i < to; i++) {
          const out = days[i].fixed || (days[i].free && (mask & (1 << bit)) !== 0);
          if (days[i].free) bit++;
          if (out) {
            const longer = Math.min(MAX_RUN, length + 1);
            gain += DAY_VALUE + BREAK_BONUS[longer] - BREAK_BONUS[length];
            length = longer;
          } else {
            length = 0;
          }
        }

        for (let used = 0; used <= leaves; used++) {
          for (let inMonth = 0; inMonth < monthDim; inMonth++) {
            const state = (used * runDim + run) * monthDim + inMonth;
            if (value[state] === -Infinity) continue;
            const already = newMonth ? 0 : inMonth;
            const split = splitLeaves(
              pick,
              slots[w],
              capped ? monthRoom[month1] - already : Infinity,
              capped ? monthRoom[month2] : Infinity
            );
            if (!split) continue;
            const total = used + split[0] + split[1];
            if (total > leaves) continue;
            const monthUsed = !capped ? 0 : month1 === month2 ? already + split[0] : split[1];
            const target = (total * runDim + length) * monthDim + monthUsed;
            const candidate = value[state] + gain;
            if (candidate > next[target]) {
              next[target] = candidate;
              back[target] = state;
              masks[target] = mask;
            }
          }
        }
      }
    }
    value = next;
    cameFrom.push(back);
    pickedMask.push(masks);
  }

  // States are ordered by leaves used, so the first maximum is the cheapest one.
  let best = 0;
  for (let s = 1; s < size; s++) if (value[s] > value[best]) best = s;

  const picked = new Set<number>();
  for (let w = weeks - 1; w >= 0; w--) {
    freeByWeek[w].forEach((i, bit) => {
      if (pickedMask[w][best] & (1 << bit)) picked.add(i);
    });
    best = cameFrom[w][best];
  }
  return picked;
};

/** Decides which picked days are leave and which are WFH. */
const assign = (model: Model, picked: Set<number>, monthRoom: number[]): Map<number, 'leave' | 'wfh'> => {
  const { days, weekStart, slots } = model;
  const result = new Map<number, 'leave' | 'wfh'>();
  const used = monthRoom.map(() => 0);

  // Put leave next to days that are already fully off, so WFH ends up at the edges.
  const distance = (index: number) => {
    for (let d = 1; d <= 7; d++) {
      if ([index - d, index + d].some(i => days[i]?.fixed && days[i].status !== 'wfh')) return d;
    }
    return 8;
  };

  slots.forEach((weekSlots, w) => {
    const chosen: number[] = [];
    for (let i = weekStart[w]; i < weekStart[w + 1]; i++) if (picked.has(i)) chosen.push(i);
    if (chosen.length === 0) return;
    const month1 = days[weekStart[w]].month;
    const pick = emptyPick();
    chosen.forEach(i => addToPick(pick, days[i], month1));
    const split = splitLeaves(
      pick,
      weekSlots,
      monthRoom[month1] - used[month1],
      (monthRoom[month1 + 1] ?? 0) - (used[month1 + 1] ?? 0)
    );
    if (!split) throw new Error('Planner produced an unaffordable week');

    split.forEach((leaveCount, half) => {
      if (leaveCount) used[month1 + half] += leaveCount;
      chosen
        .filter(i => days[i].month === month1 + half)
        .sort((a, b) => Number(days[a].canWfh) - Number(days[b].canWfh) || distance(a) - distance(b) || a - b)
        .forEach((i, rank) => result.set(i, rank < leaveCount ? 'leave' : 'wfh'));
    });
  });
  return result;
};

const summarize = (days: PlanDay[]): Break[] => {
  const breaks: Break[] = [];
  let current: Break | null = null;
  for (const day of days) {
    if (day.status === 'office') {
      current = null;
      continue;
    }
    if (!current) {
      current = { start: day.date, end: day.date, length: 0, leaveDates: [], wfhDates: [], holidays: [] };
      breaks.push(current);
    }
    current.end = day.date;
    current.length += 1;
    if (day.status === 'leave') current.leaveDates.push(day.date);
    if (day.status === 'wfh') current.wfhDates.push(day.date);
    if (day.holiday) current.holidays.push(day.holiday);
  }
  return breaks;
};

export const createPlan = (input: PlanInput): Plan => {
  if (input.end < input.start) throw new Error('The plan must end on or after its start date.');
  const model = buildModel(input);
  let room = model.monthRoom;
  let picked: Set<number>;

  if (input.goal === 'balanced') {
    // Give every month the same share, then relax it only if leaves are left over.
    let share = Math.ceil(model.leaves / room.length);
    for (;;) {
      const shared = model.monthRoom.map(r => Math.min(r, share));
      picked = pickDays(model, new Set(), shared);
      room = shared;
      const spent = [...assign(model, picked, shared).values()].filter(v => v === 'leave').length;
      if (spent >= model.leaves || model.monthRoom.every(r => r <= share) || share >= model.leaves) break;
      share += 1;
    }
  } else {
    const forced = new Set<number>();
    if (input.goal === 'longest') {
      let best = { start: 0, end: -1, leaves: 0 };
      forEachWindow(model, (start, end, leaves) => {
        const gain = end - start - (best.end - best.start);
        if (gain > 0 || (gain === 0 && leaves < best.leaves)) best = { start, end, leaves };
      });
      for (let i = best.start; i <= best.end; i++) if (model.days[i].free) forced.add(i);
    }
    picked = pickDays(model, forced, room);
  }

  const assigned = assign(model, picked, room);
  const days = model.days.map((day, i): PlanDay => ({
    date: day.date,
    iso: day.iso,
    holiday: day.holiday,
    mark: day.mark,
    status: assigned.get(i) ?? day.status,
  }));

  const breaks = summarize(days);
  const count = (status: DayStatus) => days.filter(d => d.status === status).length;
  const leavesUsed = count('leave') + days.filter(d => d.mark === 'half' && d.status === 'office').length / 2;
  const fullyOff = summarize(days.map(d => (d.status === 'wfh' ? { ...d, status: 'office' as const } : d)));
  const longest = (list: Break[]) => list.reduce((max, b) => Math.max(max, b.length), 0);

  return {
    start: input.start,
    end: input.end,
    days,
    breaks,
    longestBreak: longest(breaks),
    longestFullyOff: longest(fullyOff),
    outOfOffice: days.length - count('office'),
    onSite: count('office'),
    leavesUsed,
    leavesRemaining: input.leaves - leavesUsed,
    wfhUsed: count('wfh'),
  };
};

const MAX_SUGGESTION_LEAVES = 10;

/**
 * Best breaks around holidays, ranked by days out of the office for what they
 * cost. Suggestions never overlap, and respect everything the user has pinned.
 */
export const suggestBreaks = (input: PlanInput, limit = 8): Break[] => {
  const model = buildModel(input);
  const { days } = model;
  const candidates: { start: number; end: number; score: number }[] = [];

  forEachWindow(model, (start, end, leaves) => {
    const length = end - start + 1;
    if (length < 4 || leaves > MAX_SUGGESTION_LEAVES || days[end + 1]?.fixed) return;
    const window = days.slice(start, end + 1);
    // A holiday on a rest day adds nothing, so it is no reason to suggest a break.
    if (!window.some(d => d.status === 'holiday' && !input.restDays.includes(getDay(d.date)))) return;
    const wfh = window.filter(d => d.free).length - leaves;
    candidates.push({ start, end, score: (length - 2) / (1 + leaves + wfh / 2) });
  });
  candidates.sort((a, b) => b.score - a.score || b.end - b.start - (a.end - a.start) || a.start - b.start);

  const chosen: Break[] = [];
  const taken: { start: number; end: number }[] = [];
  for (const { start, end } of candidates) {
    if (chosen.length >= limit) break;
    if (taken.some(t => start <= t.end && end >= t.start)) continue;
    taken.push({ start, end });
    const picked = new Set<number>();
    for (let i = start; i <= end; i++) if (days[i].free) picked.add(i);
    const assigned = assign(model, picked, model.monthRoom);
    chosen.push(
      summarize(
        days.slice(start, end + 1).map((day, offset) => ({
          date: day.date,
          iso: day.iso,
          holiday: day.holiday,
          status: assigned.get(start + offset) ?? day.status,
        }))
      )[0]
    );
  }
  return chosen;
};

/** Last day of a plan that covers `months` months from `start`. */
export const planEnd = (start: Date, months: number): Date =>
  addDays(addMonths(start, months), -1);
