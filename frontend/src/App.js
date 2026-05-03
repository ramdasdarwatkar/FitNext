import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Toaster } from './components/ui/sonner';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Workout from './pages/Workout';
import Library from './pages/Library';
import History from './pages/History';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import Onboarding from './pages/Onboarding';
import { seedExercisesIfEmpty } from './lib/seed';
import { syncNow, startAutoSync } from './lib/sync';
import { db } from './lib/db';

function AppBootstrap({ children }) {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!user) return;
    (async () => {
      await seedExercisesIfEmpty(user.id);
      syncNow(user.id);
    })();
    const stop = startAutoSync(() => user.id);
    return () => stop && stop();
  }, [user?.id]);

  // Register service worker for PWA (production only)
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (loading) {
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
              <Route path="/workout" element={<Workout />} />
              <Route path="/library" element={<Library />} />
              <Route path="/history" element={<History />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
          </Routes>
          <Toaster theme="dark" />
        </AppBootstrap>
      </AuthProvider>
    </BrowserRouter>
  );
}
