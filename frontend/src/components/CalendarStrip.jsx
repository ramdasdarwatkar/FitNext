import { useEffect, useRef } from 'react';
import { dateStr } from '../lib/db';

// days: array of Date objects
// statusFor: (dateStr) => 'workout' | 'rest' | 'missed' | 'future' | null
// selectedDate: 'YYYY-MM-DD'
export default function CalendarStrip({ days, statusFor, selectedDate, onSelect }) {
  const scrollRef = useRef(null);
  const selectedRef = useRef(null);

  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedDate]);

  return (
    <div
      ref={scrollRef}
      className="flex gap-2 overflow-x-auto hide-scrollbar py-2 -mx-4 px-4 snap-x"
      data-testid="calendar-strip"
    >
      {days.map((d) => {
        const ds = dateStr(d);
        const status = statusFor(ds);
        const isSelected = ds === selectedDate;
        const isToday = ds === dateStr(new Date());
        const dotColor =
          status === 'workout' ? 'bg-green-500' :
          status === 'rest' ? 'bg-blue-400' :
          status === 'missed' ? 'bg-red-500' :
          'bg-transparent';
        return (
          <button
            key={ds}
            ref={isSelected ? selectedRef : null}
            onClick={() => onSelect(ds)}
            data-testid={`calendar-day-${ds}`}
            className={`snap-center shrink-0 flex flex-col items-center justify-center min-w-[52px] h-[68px] rounded-2xl border active:scale-95 transition-all ${
              isSelected
                ? 'bg-green-500 border-green-500 text-black'
                : isToday
                ? 'bg-[#1A1A1A] border-green-500/40 text-white'
                : 'bg-[#121212] border-white/10 text-white/70'
            }`}
          >
            <span className="text-[10px] font-bold tracking-widest uppercase opacity-70">
              {d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3)}
            </span>
            <span className="text-xl font-number leading-none mt-1">{d.getDate()}</span>
            <div className={`h-1.5 w-1.5 rounded-full mt-1 ${dotColor}`} />
          </button>
        );
      })}
    </div>
  );
}
