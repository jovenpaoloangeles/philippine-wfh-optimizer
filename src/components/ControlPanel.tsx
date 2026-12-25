import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  isStartDate,
  MAX_LEAVES,
  MAX_MONTHS,
  MAX_START,
  MAX_WFH_PER_WEEK,
  MIN_START,
  type PlannerConfig,
} from '@/utils/config';
import { LOCATIONS } from '@/utils/philippineHolidays';
import { toIso } from '@/utils/planner';
import type { Goal } from '@/utils/types';

const GOALS: Goal[] = ['longest', 'long-weekends', 'balanced'];
const NO_LOCATION = 'none';

interface SliderFieldProps {
  label: string;
  display: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({ label, display, value, min, max, step = 1, onChange }) => (
  <div className="space-y-3">
    <div className="flex items-center justify-between gap-2 text-sm font-medium">
      <span>{label}</span>
      <span className="text-primary">{display}</span>
    </div>
    <Slider aria-label={label} min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} />
  </div>
);

interface WeekdayPickerProps {
  label: string;
  selected: number[];
  onChange: (days: number[]) => void;
}

const WeekdayPicker: React.FC<WeekdayPickerProps> = ({ label, selected, onChange }) => {
  const { formatDate } = useLanguage();
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      <div className="grid grid-cols-7 gap-1">
        {[1, 2, 3, 4, 5, 6, 0].map(day => {
          const date = new Date(2026, 1, 1 + day); // Feb 1, 2026 is a Sunday.
          const on = selected.includes(day);
          return (
            <Button
              key={day}
              type="button"
              size="sm"
              variant={on ? 'default' : 'outline'}
              className="px-0 text-xs"
              aria-pressed={on}
              aria-label={formatDate(date, { weekday: 'long' })}
              onClick={() => onChange(on ? selected.filter(d => d !== day) : [...selected, day].sort())}
            >
              {formatDate(date, { weekday: 'short' })}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

interface ControlPanelProps {
  config: PlannerConfig;
  today: Date;
  onChange: (patch: Partial<Omit<PlannerConfig, 'marks'>>) => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ config, today, onChange }) => {
  const { t } = useLanguage();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t('settings')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="goal">{t('goal')}</Label>
          <Select value={config.goal} onValueChange={goal => onChange({ goal: goal as Goal })}>
            <SelectTrigger id="goal">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GOALS.map(goal => (
                <SelectItem key={goal} value={goal}>
                  {t(`goal_${goal}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{t(`goal_${config.goal}_hint`)}</p>
        </div>

        <SliderField
          label={t('wfhPerWeek')}
          display={String(config.wfhPerWeek)}
          value={config.wfhPerWeek}
          min={0}
          max={MAX_WFH_PER_WEEK}
          onChange={wfhPerWeek => onChange({ wfhPerWeek })}
        />
        <SliderField
          label={t('leaveCredits')}
          display={String(config.leaves)}
          value={config.leaves}
          min={0}
          max={MAX_LEAVES}
          step={0.5}
          onChange={leaves => onChange({ leaves })}
        />

        <div className="space-y-2">
          <Label htmlFor="start-date">{t('startDate')}</Label>
          <div className="flex gap-2">
            <Input
              id="start-date"
              type="date"
              min={MIN_START}
              max={MAX_START}
              value={config.start ?? toIso(today)}
              onChange={e => isStartDate(e.target.value) && onChange({ start: e.target.value })}
            />
            {config.start && (
              <Button type="button" variant="outline" onClick={() => onChange({ start: null })}>
                {t('useToday')}
              </Button>
            )}
          </div>
        </div>

        <SliderField
          label={t('range')}
          display={t(config.months === 1 ? 'months_one' : 'months_other', { n: config.months })}
          value={config.months}
          min={1}
          max={MAX_MONTHS}
          onChange={months => onChange({ months })}
        />

        <Collapsible>
          <CollapsibleTrigger className="group flex w-full items-center justify-between rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {t('workRules')}
            <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-6 pt-4">
            <div className="space-y-2">
              <Label htmlFor="location">{t('location')}</Label>
              <Select
                value={config.location || NO_LOCATION}
                onValueChange={value => onChange({ location: value === NO_LOCATION ? '' : value })}
              >
                <SelectTrigger id="location">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_LOCATION}>{t('locationNone')}</SelectItem>
                  {LOCATIONS.map(({ id, name }) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <WeekdayPicker label={t('restDays')} selected={config.restDays} onChange={restDays => onChange({ restDays })} />
            <WeekdayPicker
              label={t('officeDays')}
              selected={config.officeDays}
              onChange={officeDays =>
                onChange({ officeDays, requiredWfhDays: config.requiredWfhDays.filter(d => !officeDays.includes(d)) })
              }
            />
            <div className="space-y-2">
              <WeekdayPicker
                label={t('requiredWfhDays')}
                selected={config.requiredWfhDays}
                onChange={requiredWfhDays =>
                  onChange({ requiredWfhDays, officeDays: config.officeDays.filter(d => !requiredWfhDays.includes(d)) })
                }
              />
              {config.requiredWfhDays.length > 0 && (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={config.requiredWfhCounts}
                      onChange={e => onChange({ requiredWfhCounts: e.target.checked })}
                    />
                    {t('requiredWfhCounts')}
                  </label>
                  <p className="text-xs text-muted-foreground">{t('requiredWfhHint')}</p>
                </>
              )}
            </div>
            <SliderField
              label={t('monthCap')}
              display={config.monthCap === null ? t('noLimit') : String(config.monthCap)}
              value={config.monthCap ?? 11}
              min={1}
              max={11}
              onChange={cap => onChange({ monthCap: cap === 11 ? null : cap })}
            />
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
};

export default ControlPanel;
