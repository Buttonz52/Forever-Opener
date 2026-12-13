import { useEffect, useState } from 'react';

export type ViewMode = 'auto' | 'mobile' | 'desktop';
const KEY = 'opener-forge:view';
/** Phones: narrow screens, or touch-only devices that aren't tablet/desktop wide. */
const QUERY = '(max-width: 767px), (pointer: coarse) and (max-width: 1024px)';

const readMode = (): ViewMode => {
  const v = localStorage.getItem(KEY);
  return v === 'mobile' || v === 'desktop' ? v : 'auto';
};

/** Whether to show the phone layout, plus a way to force one or the other. */
export function useIsMobile() {
  const [mode, setModeState] = useState<ViewMode>(readMode);
  const [matches, setMatches] = useState(() => matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = matchMedia(QUERY);
    const on = () => setMatches(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const setMode = (m: ViewMode) => {
    if (m === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, m);
    setModeState(m);
  };
  const mobile = mode === 'auto' ? matches : mode === 'mobile';
  return { mobile, mode, setMode };
}
