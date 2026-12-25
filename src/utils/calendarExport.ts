import { addDays, format } from 'date-fns';
import type { Plan, PlanDay } from './types';

const escapeText = (text: string): string =>
  text.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');

const describe = (day: PlanDay): { kind: string; summary: string; description: string } | null => {
  switch (day.status) {
    case 'holiday':
      return {
        kind: 'holiday',
        summary: day.holiday?.name ?? 'Custom holiday',
        description: !day.holiday
          ? 'Added by you'
          : `${day.holiday.isSpecial ? 'Special non-working day' : 'Regular holiday'}${day.holiday.tentative ? ' (tentative date)' : ''}`,
      };
    case 'leave':
      return { kind: 'leave', summary: 'Leave', description: 'Planned leave day' };
    case 'wfh':
      return { kind: 'wfh', summary: 'Work from home', description: 'Planned WFH day' };
    case 'office':
      return day.mark === 'half'
        ? { kind: 'half', summary: 'Half-day leave', description: 'Planned half-day leave' }
        : null;
    default:
      return null;
  }
};

/** Builds an iCalendar file of all-day events. */
export const generateICS = (days: PlanDay[], name: string, now = new Date()): string => {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Philippine WFH Optimizer//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(name)}`,
  ];
  for (const day of days) {
    const event = describe(day);
    if (!event) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.kind}-${day.iso}@ph-wfh-optimizer`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${format(day.date, 'yyyyMMdd')}`,
      `DTEND;VALUE=DATE:${format(addDays(day.date, 1), 'yyyyMMdd')}`,
      `SUMMARY:${escapeText(event.summary)}`,
      `DESCRIPTION:${escapeText(event.description)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
};

const download = (content: string, filename: string) => {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const exportMonth = (plan: Plan, year: number, month: number) => {
  const days = plan.days.filter(d => d.date.getFullYear() === year && d.date.getMonth() === month);
  const label = format(new Date(year, month, 1), 'yyyy-MM');
  download(generateICS(days, `WFH and leave plan ${label}`), `wfh-plan-${label}.ics`);
};

export const exportPlan = (plan: Plan) =>
  download(generateICS(plan.days, 'WFH and leave plan'), 'wfh-plan.ics');
