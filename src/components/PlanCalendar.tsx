import React from 'react';
import { ChevronLeft, ChevronRight, Pin } from 'lucide-react';
import { eachDayOfInterval, eachMonthOfInterval, endOfMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { getHolidayDescription } from '@/utils/holidayDescriptions';
import { getHolidaysBetween } from '@/utils/philippineHolidays';
import { toIso } from '@/utils/planner';
import type { Mark, Plan, PlanDay } from '@/utils/types';
import { DAY_STYLES, dayStyle, PINNED_STYLE } from './dayStyles';

export type CalendarView = 'month' | 'plan';

const MARKS: Mark[] = ['free', 'wfh', 'leave', 'half', 'holiday', 'office'];

const useDayText = () => {
  const { t } = useLanguage();
  return (day: PlanDay): string =>
    day.status === 'holiday'
      ? (day.holiday?.name ?? t('customHoliday'))
      : day.mark === 'half' && day.status === 'office'
        ? t('status_half')
        : t(`status_${day.status}`);
};

interface DayCellProps {
  day: PlanDay;
  today: boolean;
  /** The company requires WFH on this weekday. */
  requiredWfh: boolean;
  onMark: (iso: string, mark: Mark | null) => void;
}

const DayCell: React.FC<DayCellProps> = ({ day, today, requiredWfh, onMark }) => {
  const { t, formatDate } = useLanguage();
  const text = useDayText()(day);
  const longDate = formatDate(day.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const description = day.holiday && getHolidayDescription(day.holiday.name);
  const quiet = day.status === 'rest' || (day.status === 'office' && !day.mark);

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={[longDate, text, day.holiday?.tentative && t('tentative'), day.mark && t('pinned')].filter(Boolean).join(', ')}
        aria-current={today ? 'date' : undefined}
        data-status={day.status}
        className={cn(
          'relative flex h-14 min-w-0 flex-col rounded-md border p-1 text-left transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:brightness-125 sm:h-16 sm:p-1.5',
          dayStyle(day),
          day.mark && PINNED_STYLE
        )}
      >
        <span className="flex w-full items-center justify-between text-sm">
          <span className={cn(today && 'rounded-full bg-primary px-1.5 font-semibold text-primary-foreground')}>
            {day.date.getDate()}
          </span>
          {day.mark && <Pin className="h-3 w-3" aria-hidden />}
        </span>
        {!quiet && <span className="mt-auto w-full truncate text-[10px] font-medium sm:text-xs">{text}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuLabel>
          {longDate}
          <div className="text-xs font-normal text-muted-foreground">
            {text}
            {description && <p className="mt-1">{description.description}</p>}
            {day.holiday?.tentative && <p className="mt-1">{t('tentativeNote')}</p>}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={day.mark ?? ''} onValueChange={mark => onMark(day.iso, mark as Mark)}>
          {/* A day that is already off can only be turned into a day on site. */}
          {MARKS.filter(m => m !== 'free' || requiredWfh || m === day.mark).filter(m => m === 'office' || m === day.mark || !['rest', 'holiday'].includes(day.status) || day.mark === 'holiday').map(m => (
            <DropdownMenuRadioItem key={m} value={m}>
              {t(`mark_${m}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {day.mark && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onMark(day.iso, null)}>{t('mark_clear')}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const Weekdays: React.FC<{ short?: boolean }> = ({ short }) => {
  const { formatDate } = useLanguage();
  return Array.from({ length: 7 }, (_, i) => (
    <div key={i} className={cn('text-center font-medium text-muted-foreground', short ? 'text-[10px]' : 'py-1 text-xs sm:text-sm')}>
      {formatDate(new Date(2026, 1, 1 + i), { weekday: short ? 'narrow' : 'short' })}
    </div>
  ));
};

const Legend: React.FC = () => {
  const { t } = useLanguage();
  const items = [
    [DAY_STYLES.leave, t('status_leave')],
    [DAY_STYLES.wfh, t('status_wfh')],
    [DAY_STYLES.regular, t('legendRegular')],
    [DAY_STYLES.special, t('legendSpecial')],
    [DAY_STYLES.rest, t('status_rest')],
    [cn(DAY_STYLES.office, PINNED_STYLE), t('legendPinned')],
  ];
  return (
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(([style, label]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn('h-3 w-3 rounded-sm border', style)} />
          {label}
        </li>
      ))}
    </ul>
  );
};

interface PlanCalendarProps {
  plan: Plan;
  location: string;
  requiredWfhDays: number[];
  today: Date;
  /** First day of the month on screen. */
  month: Date;
  onMonthChange: (month: Date) => void;
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
  onMark: (iso: string, mark: Mark | null) => void;
}

const PlanCalendar: React.FC<PlanCalendarProps> = ({
  plan,
  location,
  requiredWfhDays,
  today,
  month,
  onMonthChange,
  view,
  onViewChange,
  onMark,
}) => {
  const { t, formatDate } = useLanguage();
  const planned = new Map(plan.days.map(d => [d.iso, d]));
  const todayIso = toIso(today);
  const monthName = (date: Date) => formatDate(date, { month: 'long', year: 'numeric' });
  const move = (by: number) => onMonthChange(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const daysOf = (first: Date) => eachDayOfInterval({ start: first, end: endOfMonth(first) });
  const holidays = new Map(getHolidaysBetween(month, endOfMonth(month), location).map(h => [toIso(h.date), h]));

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-4 sm:p-6">
        {view === 'month' ? (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={t('prevMonth')} onClick={() => move(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <h2 className="min-w-36 text-center text-lg font-semibold sm:min-w-44 sm:text-xl" aria-live="polite">
              {monthName(month)}
            </h2>
            <Button variant="ghost" size="icon" aria-label={t('nextMonth')} onClick={() => move(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <h2 className="text-lg font-semibold sm:text-xl">
            {formatDate(plan.start, { month: 'short', year: 'numeric' })} – {formatDate(plan.end, { month: 'short', year: 'numeric' })}
          </h2>
        )}
        <Tabs value={view} onValueChange={v => onViewChange(v as CalendarView)}>
          <TabsList>
            <TabsTrigger value="month">{t('viewMonth')}</TabsTrigger>
            <TabsTrigger value="plan">{t('viewYear')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        {view === 'month' ? (
          <div className="grid grid-cols-7 gap-1">
            <Weekdays />
            {Array.from({ length: month.getDay() }, (_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {daysOf(month).map(date => {
              const iso = toIso(date);
              const day = planned.get(iso);
              if (day) {
                return (
                  <DayCell
                    key={iso}
                    day={day}
                    today={iso === todayIso}
                    requiredWfh={requiredWfhDays.includes(date.getDay())}
                    onMark={onMark}
                  />
                );
              }
              const holiday = holidays.get(iso);
              return (
                <div
                  key={iso}
                  title={[holiday?.name, t('outsidePlan')].filter(Boolean).join(', ')}
                  className="flex h-14 min-w-0 flex-col rounded-md border border-dashed p-1 text-sm text-muted-foreground opacity-60 sm:h-16 sm:p-1.5"
                >
                  {date.getDate()}
                  {holiday && <span className="mt-auto truncate text-[10px] sm:text-xs">{holiday.name}</span>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {eachMonthOfInterval({ start: plan.start, end: plan.end }).map(first => (
              <button
                key={toIso(first)}
                type="button"
                aria-label={t('openMonth', { month: monthName(first) })}
                className="flex flex-col rounded-md border p-2 text-left hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  onMonthChange(first);
                  onViewChange('month');
                }}
              >
                <div className="mb-1 text-sm font-medium">{monthName(first)}</div>
                <div className="grid w-full grid-cols-7 gap-px">
                  <Weekdays short />
                  {Array.from({ length: first.getDay() }, (_, i) => (
                    <div key={`blank-${i}`} />
                  ))}
                  {daysOf(first).map(date => {
                    const day = planned.get(toIso(date));
                    return (
                      <div
                        key={toIso(date)}
                        className={cn('rounded-sm text-center text-[10px] leading-5', day ? dayStyle(day) : 'text-muted-foreground opacity-50')}
                      >
                        {date.getDate()}
                      </div>
                    );
                  })}
                </div>
              </button>
            ))}
          </div>
        )}
        <Legend />
      </CardContent>
    </Card>
  );
};

export default PlanCalendar;
