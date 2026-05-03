import { Navigate, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CaretLeft } from '@phosphor-icons/react';

const TITLES = {
  '/workout': 'Workout',
  '/profile/personal': 'Personal Details',
  '/profile/goal': 'Goal',
  '/profile/measurements': 'Measurements',
  '/profile/levels': 'Levels & XP',
  '/profile/preferences': 'Preferences',
  '/profile/account': 'Account',
};

export default function SubLayout({ title, backTo }) {
  const { session, loading } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="h-10 w-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  let pageTitle = title;
  if (!pageTitle) {
    const key = loc.pathname.startsWith('/history/') ? '/history/detail' : loc.pathname;
    pageTitle = TITLES[key] || (loc.pathname.startsWith('/history/') ? 'Workout Detail' : '');
  }
  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <div className="max-w-md mx-auto pt-safe pb-safe">
        <div className="flex items-center gap-3 px-4 pt-4 pb-2" data-testid="sub-header">
          <button
            onClick={() => (backTo ? nav(backTo) : nav(-1))}
            className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center active:scale-95"
            data-testid="sub-back"
          >
            <CaretLeft size={20} weight="bold" />
          </button>
          <h1 className="font-heading text-2xl font-bold uppercase tracking-tight">{pageTitle}</h1>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
