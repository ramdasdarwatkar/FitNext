import { useEffect, useRef, useState } from 'react';
import { Play, Pause, ArrowClockwise, SkipForward } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';

export default function RestTimer({ seconds, onComplete, onSkip }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(true);
  const intervalRef = useRef(null);

  useEffect(() => {
    setRemaining(seconds);
    setRunning(true);
  }, [seconds]);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(intervalRef.current);
          onComplete && onComplete();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running, onComplete]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        className="fixed left-0 right-0 bottom-20 z-40 px-4 pb-3"
        data-testid="rest-timer"
      >
        <div className="max-w-md mx-auto bg-[#121212] border border-green-500/30 rounded-2xl p-3 flex items-center gap-3 shadow-[0_0_24px_rgba(34,197,94,0.2)]">
          <div className="flex-1">
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Rest Timer</p>
            <p className="font-mono-timer text-3xl text-green-500 leading-none mt-1" data-testid="rest-timer-display">
              {mm}:{ss}
            </p>
          </div>
          <button
            onClick={() => setRunning((r) => !r)}
            className="h-11 w-11 rounded-xl bg-white/5 flex items-center justify-center active:scale-95"
            data-testid="rest-timer-toggle"
          >
            {running ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
          </button>
          <button
            onClick={() => setRemaining(seconds)}
            className="h-11 w-11 rounded-xl bg-white/5 flex items-center justify-center active:scale-95"
            data-testid="rest-timer-reset"
          >
            <ArrowClockwise size={18} />
          </button>
          <button
            onClick={onSkip}
            className="h-11 px-3 rounded-xl bg-green-500 text-black font-bold text-xs uppercase tracking-wider active:scale-95"
            data-testid="rest-timer-skip"
          >
            Skip
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
