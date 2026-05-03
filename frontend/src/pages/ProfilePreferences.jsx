import { useTheme } from '../lib/theme';
import { Sun, Moon } from '@phosphor-icons/react';

export default function ProfilePreferences() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-preferences-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">App Preferences</p>

        <div className="py-3 border-b border-white/5">
          <p className="text-white font-semibold mb-2">Theme</p>
          <div className="grid grid-cols-2 gap-2" data-testid="theme-toggle">
            <button
              onClick={() => setTheme('dark')}
              data-testid="theme-dark"
              className={`h-12 rounded-xl flex items-center justify-center gap-2 font-bold uppercase tracking-wider text-sm active:scale-95 transition-colors ${
                theme === 'dark' ? 'bg-green-500 text-black' : 'bg-white/5 border border-white/10 text-white/70'
              }`}
            >
              <Moon size={16} weight="fill" /> Dark
            </button>
            <button
              onClick={() => setTheme('light')}
              data-testid="theme-light"
              className={`h-12 rounded-xl flex items-center justify-center gap-2 font-bold uppercase tracking-wider text-sm active:scale-95 transition-colors ${
                theme === 'light' ? 'bg-green-500 text-black' : 'bg-white/5 border border-white/10 text-white/70'
              }`}
            >
              <Sun size={16} weight="fill" /> Light
            </button>
          </div>
        </div>

        <div className="flex justify-between items-center py-3 border-b border-white/5">
          <div>
            <p className="text-white font-semibold">Units</p>
            <p className="text-xs text-white/50">Metric (kg, cm)</p>
          </div>
          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded-full bg-green-500/15 text-green-400">Active</span>
        </div>

        <div className="flex justify-between items-center py-3">
          <div>
            <p className="text-white font-semibold">Offline mode</p>
            <p className="text-xs text-white/50">Always on — data is local-first</p>
          </div>
          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded-full bg-green-500/15 text-green-400">On</span>
        </div>
      </div>
    </div>
  );
}
