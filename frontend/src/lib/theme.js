import { useEffect, useState, useCallback } from 'react';

const KEY = 'fitpwa-theme';

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme);
}

export function useTheme() {
  const [theme, setThemeState] = useState(() => {
    if (typeof window === 'undefined') return 'dark';
    return window.localStorage.getItem(KEY) || 'dark';
  });

  useEffect(() => {
    apply(theme);
    window.localStorage.setItem(KEY, theme);
  }, [theme]);

  const setTheme = useCallback((t) => setThemeState(t), []);
  const toggle = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), []);
  return { theme, setTheme, toggle };
}

// Bootstrap on import so early paint matches stored theme
if (typeof window !== 'undefined') {
  apply(window.localStorage.getItem(KEY) || 'dark');
}
