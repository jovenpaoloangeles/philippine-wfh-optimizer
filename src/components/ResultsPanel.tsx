import React from 'react';
import { Calendar, Download, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { exportMonth, exportPlan } from '@/utils/calendarExport';
import { shareUrl, type PlannerConfig } from '@/utils/config';
import { toIso } from '@/utils/planner';
import type { Plan } from '@/utils/types';

interface ResultsPanelProps {
  plan: Plan;
  config: PlannerConfig;
  month: Date;
  today: Date;
}

const ResultsPanel: React.FC<ResultsPanelProps> = ({ plan, config, month, today }) => {
  const { t, formatDate } = useLanguage();
  const leaves = plan.days.filter(d => d.status === 'leave' || (d.mark === 'half' && d.status === 'office'));
  const monthInPlan = plan.days.some(d => d.iso.startsWith(toIso(month).slice(0, 7)));

  const share = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(config, today));
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const stats = [
    [t('longestBreak'), plan.longestBreak, t('longestBreakHint', { n: plan.longestFullyOff })],
    [t('outOfOffice'), plan.outOfOffice, t('outOfOfficeHint', { n: plan.days.length })],
    [t('onSite'), plan.onSite, t('onSiteHint', { n: plan.wfhUsed })],
    [t('leavesUsed'), plan.leavesUsed, t('leavesLeft', { n: Math.max(0, plan.leavesRemaining) })],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t('results')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([label, value, hint]) => (
            <div key={label} className="flex flex-col rounded-lg bg-muted p-3 text-center">
              <dt className="order-2 text-sm">{label}</dt>
              <dd className="order-1 text-3xl font-bold text-primary">{value}</dd>
              <dd className="order-3 text-xs text-muted-foreground">{hint}</dd>
            </div>
          ))}
        </dl>

        {plan.leavesRemaining < 0 && (
          <p role="alert" className="text-sm text-destructive">
            {t('overCredits', { used: plan.leavesUsed, total: config.leaves })}
          </p>
        )}

        <div className="text-sm">
          <h3 className="font-medium">{t('leaveDates')}</h3>
          <p className="text-muted-foreground">
            {leaves
              .map(
                d =>
                  formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' }) +
                  (d.status === 'office' ? ` (${t('status_half')})` : '')
              )
              .join('; ') || t('none')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={share} size="sm">
            <Share2 className="h-4 w-4" />
            {t('share')}
          </Button>
          <Button onClick={() => exportPlan(plan)} variant="outline" size="sm">
            <Download className="h-4 w-4" />
            {t('exportPlan')}
          </Button>
          {monthInPlan && (
            <Button onClick={() => exportMonth(plan, month.getFullYear(), month.getMonth())} variant="outline" size="sm">
              <Calendar className="h-4 w-4" />
              {t('exportMonth', { month: formatDate(month, { month: 'long' }) })}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ResultsPanel;
