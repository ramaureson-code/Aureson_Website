import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { toTop } from '../lib/smooth';

/** Appears after a long scroll, bottom left (the chat button is on the right). */
export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setShow((v) => (v ? window.scrollY > 500 : window.scrollY > 1100))); };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.button type="button" aria-label="Back to top" onClick={() => toTop()} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.9 }} transition={{ duration: 0.25 }}
          className="fixed bottom-5 left-4 z-30 grid h-12 w-12 place-items-center rounded-full bg-ink text-white shadow-lift transition-colors hover:bg-brand-500 sm:left-6 lg:bottom-6">
          <ArrowUp size={20} aria-hidden />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
