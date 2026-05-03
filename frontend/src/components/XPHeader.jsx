import { motion, AnimatePresence } from 'framer-motion';
import { levelFromXp } from '../lib/xp';
import { Lightning } from '@phosphor-icons/react';

export default function XPHeader({ xp = 0, recentGain = null }) {
  const { current, next, toNext, pct } = levelFromXp(xp);
  return (
    <div data-testid="xp-header" className="relative pt-2 pb-1">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Level {current.level}</p>
          <h2 className="font-heading text-3xl font-black uppercase tracking-tight text-white leading-none mt-0.5" data-testid="level-name">
            {current.name}
          </h2>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1 justify-end">
            <Lightning size={16} weight="fill" className="text-green-500" />
            <span className="font-number text-3xl text-green-500" data-testid="xp-value">{xp}</span>
          </div>
          <p className="text-[10px] font-bold tracking-wider uppercase text-white/40 mt-0.5">
            {next ? `${toNext} XP to ${next.name}` : 'MAX LEVEL'}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="h-2 w-full bg-white/10 rounded-full overflow-hidden"
        data-testid="xp-progress-bar"
      >
        <motion.div
          className="h-full bg-gradient-to-r from-green-500 to-emerald-400"
          style={{ boxShadow: '0 0 12px rgba(34, 197, 94, 0.55)' }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </div>

      {/* Floating XP gain */}
      <AnimatePresence>
        {recentGain && (
          <motion.div
            key={recentGain.id}
            className="absolute -top-2 right-0 pointer-events-none"
            initial={{ opacity: 0, y: 0, scale: 0.7 }}
            animate={{ opacity: 1, y: -70, scale: 1.1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            data-testid="xp-gain-toast"
          >
            <span className={`font-number text-2xl ${recentGain.delta >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {recentGain.delta >= 0 ? '+' : ''}{recentGain.delta} XP
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
