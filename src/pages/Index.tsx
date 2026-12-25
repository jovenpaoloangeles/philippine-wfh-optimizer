import { useState } from 'react';
import { parseISO, startOfDay, startOfMonth } from 'date-fns';
import { Languages, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import BreakList from '@/components/BreakList';
import ControlPanel from '@/components/ControlPanel';
import HolidayInfo from '@/components/HolidayInfo';
import PlanCalendar, { type CalendarView } from '@/components/PlanCalendar';
import ResultsPanel from '@/components/ResultsPanel';
import ThemeToggle from '@/components/ThemeToggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useOnline } from '@/hooks/useOnline';
import { usePlanner } from '@/hooks/usePlanner';
import { isEstimatedYear } from '@/utils/philippineHolidays';
import { toIso } from '@/utils/planner';
import type { Break, Mark } from '@/utils/types';

const Index = () => {
  const { t, language, setLanguage } = useLanguage();
  const [today] = useState(() => startOfDay(new Date()));
  const { config, plan, suggestions, shared, canUndo, update, mark, undoMark, closeShared } = usePlanner(today);
  const [month, setMonth] = useState(() => startOfMonth(plan.start));
  const [view, setView] = useState<CalendarView>('month');
  const online = useOnline();

  const marksFor = (b: Break): Record<string, Mark> =>
    Object.fromEntries([
      ...b.leaveDates.map(d => [toIso(d), 'leave' as const]),
      ...b.wfhDates.map(d => [toIso(d), 'wfh' as const]),
    ]);

  const show = (b: Break) => {
    setMonth(startOfMonth(b.start));
    setView('month');
  };

  const estimatedYears = [...new Set([plan.start.getFullYear(), plan.end.getFullYear()])].filter(isEstimatedYear);

  return (
    <div className="min-h-screen bg-gray-50 p-4 dark:bg-background md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{t('appTitle')}</h1>
            <p className="text-muted-foreground">{t('appSubtitle')}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-9" disabled={!canUndo} onClick={undoMark}>
              <Undo2 className="h-4 w-4" />
              {t('undo')}
            </Button>
            <Button
              variant="outline"
              className="h-9"
              aria-label={t('language')}
              onClick={() => setLanguage(language === 'en' ? 'fil' : 'en')}
            >
              <Languages className="h-4 w-4" />
              {language === 'en' ? 'Filipino' : 'English'}
            </Button>
            <ThemeToggle />
          </div>
        </header>

        {shared && (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              {t('sharedNotice')}
              <span className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => closeShared(true)}>
                  {t('sharedKeep')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    closeShared(false);
                    setMonth(startOfMonth(today));
                  }}
                >
                  {t('sharedBack')}
                </Button>
              </span>
            </AlertDescription>
          </Alert>
        )}
        {!online && (
          <Alert>
            <AlertDescription>{t('offline')}</AlertDescription>
          </Alert>
        )}
        {estimatedYears.length > 0 && (
          <Alert>
            <AlertDescription>{t('estimated', { year: estimatedYears.join(', ') })}</AlertDescription>
          </Alert>
        )}

        <HolidayInfo />

        <main className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <PlanCalendar
              plan={plan}
              location={config.location}
              requiredWfhDays={config.requiredWfhDays}
              today={today}
              month={month}
              onMonthChange={setMonth}
              view={view}
              onViewChange={setView}
              onMark={(iso, value) => mark({ [iso]: value })}
            />
            <ResultsPanel plan={plan} config={config} month={month} today={today} />
          </div>
          <div className="min-w-0 lg:row-span-2">
            <ControlPanel
              config={config}
              today={today}
              onChange={patch => {
                update(patch);
                if (patch.start !== undefined) setMonth(startOfMonth(patch.start ? parseISO(patch.start) : today));
              }}
            />
          </div>
          <div className="min-w-0 lg:col-span-2">
            <BreakList
              breaks={suggestions}
              isApplied={b => Object.entries(marksFor(b)).every(([iso, value]) => config.marks[iso] === value)}
              onShow={show}
              onApply={b => {
                mark(marksFor(b));
                show(b);
                toast.success(t('appliedToast'));
              }}
            />
          </div>
        </main>

        <footer className="space-y-1 pt-4 text-center text-sm text-muted-foreground">
          <p>{t('sources')}</p>
          <p>
            {t('builtBy')}{' '}
            <a
              href="https://github.com/jovenpaoloangeles"
              className="underline transition-colors hover:text-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              Joven Angeles
            </a>
          </p>
        </footer>
      </div>
    </div>
  );
};

export default Index;
