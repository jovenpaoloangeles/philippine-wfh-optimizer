import React from 'react';
import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useLanguage } from '@/contexts/LanguageContext';

const HolidayInfo: React.FC = () => {
  const { t } = useLanguage();
  return (
    <Collapsible className="rounded-lg border bg-card">
      <CollapsibleTrigger className="group flex w-full items-center justify-between rounded-lg px-4 py-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {t('helpTitle')}
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="list-disc space-y-1 px-4 pb-4 pl-8 text-sm text-muted-foreground">
          {(['help1', 'help2', 'help3', 'help4', 'help5'] as const).map(key => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default HolidayInfo;
