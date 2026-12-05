import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export type ThemePref = 'light' | 'dark' | 'system';
type Resolved = 'light' | 'dark';

const ThemeCtx = createContext<{
  pref: ThemePref;
  theme: Resolved;
  setPref: (p: ThemePref) => void;
  toggle: () => void;
}>({ pref: 'system', theme: 'light', setPref: () => {}, toggle: () => {} });

const mq = () => window.matchMedia('(prefers-color-scheme: dark)');

function readPref(): ThemePref {
  const v = localStorage.getItem('theme');
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPref] = useState<ThemePref>(readPref);
  const [systemDark, setSystemDark] = useState(() => mq().matches);

  useEffect(() => {
    const m = mq();
    const h = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);

  const theme: Resolved = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', pref);
  }, [theme, pref]);

  return (
    <ThemeCtx.Provider
      value={{
        pref,
        theme,
        setPref,
        toggle: () => setPref(theme === 'light' ? 'dark' : 'light'),
      }}
    >
      {children}
    </ThemeCtx.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeCtx);
}
