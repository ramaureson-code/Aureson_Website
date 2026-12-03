import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Heart } from 'lucide-react';

type Kind = 'ok' | 'wish';
interface Item { id: number; text: string; kind: Kind }
const Ctx = createContext<{ show: (text: string, kind?: Kind) => void }>({ show: () => undefined });
export const useToast = () => useContext(Ctx);

/** Small confirmations ("Saved to wishlist"). One live region, newest three shown, each gone after ~2.6 s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const n = useRef(0);
  const show = useCallback((text: string, kind: Kind = 'ok') => {
    const id = ++n.current;
    setItems((p) => [...p.slice(-2), { id, text, kind }]);
    window.setTimeout(() => setItems((p) => p.filter((x) => x.id !== id)), 2600);
  }, []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[95] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.22 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-[14px] font-medium text-white shadow-lift">
              {t.kind === 'wish' ? <Heart size={15} className="fill-brand-500 text-brand-500" aria-hidden /> : <Check size={15} className="text-emerald-400" aria-hidden />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
