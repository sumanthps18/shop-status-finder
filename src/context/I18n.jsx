import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import en from '../translations/en';
import kn from '../translations/kn';

const I18nContext = createContext(null);
const dictionaries = { en, kn };

export function I18nProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem('shopnear:language') === 'kn' ? 'kn' : 'en'; }
    catch { return 'en'; }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    try { localStorage.setItem('shopnear:language', language); } catch { /* Optional persistence. */ }
  }, [language]);
  const value = useMemo(() => ({
    language,
    setLanguage: (next) => setLanguage(next === 'kn' ? 'kn' : 'en'),
    t: (key, parameters = {}) => {
      const template = dictionaries[language][key] || en[key] || key;
      return template.replace(/\{(\w+)\}/g, (match, name) => parameters[name] ?? match);
    },
  }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
