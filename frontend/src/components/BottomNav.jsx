import { NavLink } from 'react-router-dom';
import { House, Books, ClockCounterClockwise, ChartLine, UserCircle } from '@phosphor-icons/react';

const items = [
  { to: '/', label: 'Home', icon: House, testid: 'nav-dashboard' },
  { to: '/library', label: 'Library', icon: Books, testid: 'nav-library' },
  { to: '/history', label: 'History', icon: ClockCounterClockwise, testid: 'nav-history' },
  { to: '/analytics', label: 'Stats', icon: ChartLine, testid: 'nav-analytics' },
  { to: '/profile', label: 'Profile', icon: UserCircle, testid: 'nav-profile' },
];

export default function BottomNav() {
  return (
    <nav
      data-testid="bottom-nav"
      className="fixed bottom-0 left-0 right-0 h-20 bg-[#0A0A0A]/95 backdrop-blur-2xl border-t border-white/10 z-50 pb-safe"
    >
      <div className="max-w-md mx-auto h-full flex justify-around items-center px-2">
        {items.map(({ to, label, icon: Icon, testid }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            data-testid={testid}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-lg min-w-[56px] active:scale-95 transition-transform ${
                isActive ? 'text-green-500' : 'text-white/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={26} weight={isActive ? 'duotone' : 'regular'} />
                <span className="text-[10px] font-bold tracking-wider uppercase">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
