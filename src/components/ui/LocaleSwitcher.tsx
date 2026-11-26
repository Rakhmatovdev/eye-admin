import React from 'react';
import { useLocaleStore } from '../../store/localeStore';
import { LOCALES } from '../../lib/i18n';

export const LocaleSwitcher: React.FC = () => {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);

  return (
    <div className="flex items-center gap-0.5 bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-lg p-0.5">
      {LOCALES.map((l) => (
        <button
          key={l.code}
          onClick={() => setLocale(l.code)}
          className={`px-2 py-1 rounded-md text-xxs font-bold transition-all ${
            locale === l.code
              ? 'bg-blue-600 text-white'
              : 'text-[var(--chrome-text-500)] hover:text-[var(--chrome-text-300)] hover:bg-[var(--chrome-bg-800)]'
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
};
