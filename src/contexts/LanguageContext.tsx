import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { en, fil, type MessageKey } from '@/i18n/messages';

export type Language = 'en' | 'fil';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  /** Formats a date in the chosen language. */
  formatDate: (date: Date, options: Intl.DateTimeFormatOptions) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};

const readLanguage = (): Language => {
  try {
    return localStorage.getItem('language') === 'fil' ? 'fil' : 'en';
  } catch {
    return 'en';
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>(readLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem('language', language);
    } catch {
      // Not being able to remember the language is fine.
    }
  }, [language]);

  const value = useMemo<LanguageContextType>(() => {
    const messages = language === 'fil' ? fil : en;
    return {
      language,
      setLanguage,
      t: (key, values = {}) => messages[key].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? '')),
      formatDate: (date, options) =>
        new Intl.DateTimeFormat(language === 'fil' ? 'fil-PH' : 'en-US', options).format(date),
    };
  }, [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
