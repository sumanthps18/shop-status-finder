import { createContext, useCallback, useContext, useRef, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useI18n } from './I18n';
const Context = createContext(null);
export function ToastProvider({ children }) {
  const { t } = useI18n();
  const [items, setItems] = useState([]); const timers = useRef(new Set());
  const toast = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID(); setItems(prev => [...prev.slice(-3), { id, message, type }]);
    const timer = setTimeout(() => { setItems(prev => prev.filter(item => item.id !== id)); timers.current.delete(timer); }, 5500); timers.current.add(timer);
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return <Context.Provider value={{ toast }}>{children}<div className="toast-region" aria-live="polite">{items.map(item => <div key={item.id} className={`toast toast-${item.type}`} role={item.type === 'error' ? 'alert' : 'status'}>{item.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}<span>{item.message}</span><button aria-label={t('Dismiss notification')} onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))}><X size={16} /></button></div>)}</div></Context.Provider>;
}
export const useToast = () => useContext(Context);
