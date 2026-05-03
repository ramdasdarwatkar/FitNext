import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Toaster } from './components/ui/sonner';
import Layout from './components/Layout';
import SubLayout from './components/SubLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Workout from './pages/Workout';
import Library from './pages/Library';
import History from './pages/History';
import HistoryDetail from './pages/HistoryDetail';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import ProfilePersonal from './pages/ProfilePersonal';
import ProfileGoal from './pages/ProfileGoal';
import ProfileMeasurements from './pages/ProfileMeasurements';
import ProfileLevels from './pages/ProfileLevels';
import ProfilePreferences from './pages/ProfilePreferences';
import ProfileAccount from './pages/ProfileAccount';
import Onboarding from './pages/Onboarding';
import { seedExercisesIfEmpty } from './lib/seed';
import { syncNow, startAutoSync } from './lib/sync';
import { supabase } from './lib/supabase';
import { db } from './lib/db';
import './lib/theme';
import { useState } from 'react';

function AppBootstrap({ children }) {
  const { user, loading } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) { setReady(true); return; }
    let cancelled = false;
    (async () => {
      try {
        // Eager pull of profile from Supabase before dashboard renders
        const { data } = await supabase.from('profile').select('*').eq('id', user.id).maybeSingle();
        if (data && !cancelled) await db.profile.put(data);
      } catch (e) {
        console.warn('profile prefetch failed', e?.message);
      }
      try { await seedExercisesIfEmpty(user.id); } catch {}
      syncNow(user.id);
      if (!cancelled) setReady(true);
    })();
    const stop = startAutoSync(() => user?.id);
    return () => { cancelled = true; stop && stop(); };
  }, [user?.id, loading]);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (loading || !ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A]">
        <div className="h-10 w-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppBootstrap>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/library" element={<Library />} />
              <Route path="/history" element={<History />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
            <Route element={<SubLayout />}>
              <Route path="/workout" element={<Workout />} />
              <Route path="/history/:date" element={<HistoryDetail />} />
              <Route path="/profile/personal" element={<ProfilePersonal />} />
              <Route path="/profile/goal" element={<ProfileGoal />} />
              <Route path="/profile/measurements" element={<ProfileMeasurements />} />
              <Route path="/profile/levels" element={<ProfileLevels />} />
              <Route path="/profile/preferences" element={<ProfilePreferences />} />
              <Route path="/profile/account" element={<ProfileAccount />} />
            </Route>
          </Routes>
          <Toaster theme="dark" />
        </AppBootstrap>
      </AuthProvider>
    </BrowserRouter>
  );
}
