import { useState } from 'react';

// intensityMap: { chest: 0-1, back: 0-1, ... } by muscle_group key
export default function BodyMap({ intensityMap = {} }) {
  const [view, setView] = useState('front');

  const fillFor = (group) => {
    const intensity = intensityMap[group] || 0;
    if (intensity === 0) return 'rgba(255,255,255,0.06)';
    const alpha = Math.min(1, 0.25 + intensity * 0.75);
    return `rgba(34, 197, 94, ${alpha})`;
  };

  const strokeFor = () => 'rgba(255,255,255,0.15)';

  return (
    <div data-testid="body-map" className="w-full flex flex-col items-center gap-4">
      <div className="flex gap-2 bg-[#1A1A1A] rounded-xl p-1 border border-white/5">
        <button
          onClick={() => setView('front')}
          data-testid="body-map-front"
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${view === 'front' ? 'bg-green-500 text-black' : 'text-white/60'}`}
        >Front</button>
        <button
          onClick={() => setView('back')}
          data-testid="body-map-back"
          className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${view === 'back' ? 'bg-green-500 text-black' : 'text-white/60'}`}
        >Back</button>
      </div>

      <div className="w-full flex justify-center">
        {view === 'front' ? (
          <svg viewBox="0 0 200 360" className="h-[280px]" fill="none">
            {/* Head */}
            <ellipse cx="100" cy="28" rx="18" ry="22" stroke={strokeFor()} fill="rgba(255,255,255,0.04)" />
            {/* Neck */}
            <rect x="92" y="48" width="16" height="10" fill="rgba(255,255,255,0.04)" stroke={strokeFor()} />
            {/* Shoulders */}
            <path d="M55 70 Q100 58 145 70 L150 90 Q125 80 100 80 Q75 80 50 90 Z" fill={fillFor('shoulders')} stroke={strokeFor()} />
            {/* Chest */}
            <path d="M60 90 Q100 85 140 90 L138 140 Q100 135 62 140 Z" fill={fillFor('chest')} stroke={strokeFor()} />
            {/* Core / abs */}
            <path d="M70 142 L130 142 L128 210 L72 210 Z" fill={fillFor('core')} stroke={strokeFor()} />
            {/* Biceps */}
            <path d="M42 95 L58 95 L62 150 L48 160 Z" fill={fillFor('biceps')} stroke={strokeFor()} />
            <path d="M142 95 L158 95 L152 160 L138 150 Z" fill={fillFor('biceps')} stroke={strokeFor()} />
            {/* Forearms */}
            <path d="M46 162 L62 152 L66 210 L52 214 Z" fill={fillFor('forearms')} stroke={strokeFor()} />
            <path d="M154 162 L138 152 L134 210 L148 214 Z" fill={fillFor('forearms')} stroke={strokeFor()} />
            {/* Legs - quads */}
            <path d="M72 212 L100 212 L96 300 L70 300 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            <path d="M128 212 L100 212 L104 300 L130 300 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            {/* Calves */}
            <path d="M74 302 L96 302 L92 350 L76 350 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            <path d="M126 302 L104 302 L108 350 L124 350 Z" fill={fillFor('legs')} stroke={strokeFor()} />
          </svg>
        ) : (
          <svg viewBox="0 0 200 360" className="h-[280px]" fill="none">
            {/* Head */}
            <ellipse cx="100" cy="28" rx="18" ry="22" stroke={strokeFor()} fill="rgba(255,255,255,0.04)" />
            <rect x="92" y="48" width="16" height="10" fill="rgba(255,255,255,0.04)" stroke={strokeFor()} />
            {/* Traps/Shoulders */}
            <path d="M55 70 Q100 58 145 70 L150 95 Q125 82 100 82 Q75 82 50 95 Z" fill={fillFor('shoulders')} stroke={strokeFor()} />
            {/* Upper back */}
            <path d="M60 95 Q100 90 140 95 L138 145 Q100 140 62 145 Z" fill={fillFor('back')} stroke={strokeFor()} />
            {/* Lower back */}
            <path d="M68 145 L132 145 L130 210 L70 210 Z" fill={fillFor('back')} stroke={strokeFor()} />
            {/* Triceps */}
            <path d="M42 95 L58 95 L62 150 L48 160 Z" fill={fillFor('triceps')} stroke={strokeFor()} />
            <path d="M142 95 L158 95 L152 160 L138 150 Z" fill={fillFor('triceps')} stroke={strokeFor()} />
            {/* Forearms */}
            <path d="M46 162 L62 152 L66 210 L52 214 Z" fill={fillFor('forearms')} stroke={strokeFor()} />
            <path d="M154 162 L138 152 L134 210 L148 214 Z" fill={fillFor('forearms')} stroke={strokeFor()} />
            {/* Glutes */}
            <path d="M72 210 L128 210 L124 250 L76 250 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            {/* Hamstrings */}
            <path d="M76 250 L100 250 L98 310 L78 310 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            <path d="M124 250 L100 250 L102 310 L122 310 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            {/* Calves */}
            <path d="M80 310 L98 310 L94 352 L82 352 Z" fill={fillFor('legs')} stroke={strokeFor()} />
            <path d="M120 310 L102 310 L106 352 L118 352 Z" fill={fillFor('legs')} stroke={strokeFor()} />
          </svg>
        )}
      </div>
    </div>
  );
}
