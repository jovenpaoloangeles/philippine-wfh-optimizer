import React from 'react';
import { Check, Pin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useLanguage } from '@/contexts/LanguageContext';
import { toIso } from '@/utils/planner';
import type { Break } from '@/utils/types';

interface BreakListProps {
  breaks: Break[];
  /** True when every day the break needs is already pinned. */
  isApplied: (b: Break) => boolean;
  onApply: (b: Break) => void;
  onShow: (b: Break) => void;
}

const BreakList: React.FC<BreakListProps> = ({ breaks, isApplied, onApply, onShow }) => {
  const { t, formatDate } = useLanguage();
  const short = (date: Date) => formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t('breaksTitle')}</CardTitle>
        <CardDescription>{t('breaksHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        {breaks.length === 0 && <p className="text-sm text-muted-foreground">{t('breaksEmpty')}</p>}
        <ol className="divide-y">
          {breaks.map(b => {
            const cost = [
              b.leaveDates.length > 0 && t('costLeave', { n: b.leaveDates.length }),
              b.wfhDates.length > 0 && t('costWfh', { n: b.wfhDates.length }),
            ].filter(Boolean);
            const needed = [
              b.leaveDates.length > 0 && `${t('status_leave')}: ${b.leaveDates.map(short).join('; ')}`,
              b.wfhDates.length > 0 && `${t('status_wfh')}: ${b.wfhDates.map(short).join('; ')}`,
            ].filter(Boolean);
            const free = needed.length === 0;
            const applied = !free && isApplied(b);
            return (
              <li key={toIso(b.start)} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="w-14 shrink-0 text-center">
                  <div className="text-2xl font-bold text-primary">{b.length}</div>
                  <div className="text-xs text-muted-foreground">{t('days', { n: '' }).trim()}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <button type="button" className="text-left font-medium hover:underline" onClick={() => onShow(b)}>
                    {short(b.start)} – {short(b.end)}
                  </button>
                  <div className="text-sm text-muted-foreground">{b.holidays.map(h => (h.tentative ? `${h.name} (${t('tentative')})` : h.name)).join(', ')}</div>
                  <div className="text-sm">{cost.length ? cost.join(' + ') : t('costFree')}</div>
                  {needed.map(line => (
                    <div key={String(line)} className="text-xs text-muted-foreground">
                      {line}
                    </div>
                  ))}
                </div>
                {!free && (
                  <Button variant="outline" size="sm" disabled={applied} onClick={() => onApply(b)}>
                    {applied ? <Check className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    {t(applied ? 'applied' : 'apply')}
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
};

export default BreakList;
