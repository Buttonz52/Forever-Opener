import { useEffect, useMemo, useState } from 'react';
import { useAppState } from './state';
import { resolveConfig } from './engine/config';
import { RACE_BY_ID } from './data/races';
import { TimelinePage } from './pages/TimelinePage';
import { TalentsPage } from './pages/TalentsPage';
import { AdvancedPage } from './pages/AdvancedPage';
import { TooltipProvider } from './components/Tooltip';
import { TREES, TREE_ORDER } from './data/talentTrees';
import { MobileApp } from './MobileApp';
import { SupportLink } from './components/SupportLink';
import { useIsMobile } from './useIsMobile';

type Page = 'timeline' | 'talents' | 'advanced';
const PAGES: { id: Page; label: string }[] = [
  { id: 'timeline', label: 'Timeline' },
  { id: 'talents', label: 'Talents' },
  { id: 'advanced', label: 'Advanced' },
];

const pageFromHash = (): Page => {
  const m = location.hash.match(/^#\/(\w+)/);
  return (PAGES.find((p) => p.id === m?.[1])?.id ?? 'timeline') as Page;
};

export default function App() {
  const app = useAppState();
  const [page, setPage] = useState<Page>(pageFromHash);
  useEffect(() => {
    const on = () => setPage(pageFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  const resolved = useMemo(() => resolveConfig(app.state.config), [app.state.config]);
  const view = useIsMobile();
  const split = TREES.map((t) => TREE_ORDER[t].reduce((n, s) => n + (app.state.config.talents[s.id] ?? 0), 0)).join('/');

  if (view.mobile) {
    return (
      <TooltipProvider resolved={resolved}>
        <MobileApp app={app} resolved={resolved} setViewMode={view.setMode} />
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider resolved={resolved}>
      <div className="app">
        <header className="topbar">
          <div className="brand">Forever Opener</div>
          <nav className="tabs" aria-label="Pages">
            {PAGES.map((p) => (
              <a key={p.id} href={`#/${p.id}`} className={page === p.id ? 'active' : ''} aria-current={page === p.id ? 'page' : undefined}>
                {p.label}
              </a>
            ))}
          </nav>
          <div className="chips">
            <SupportLink compact />
            <a className="chip" href="#/talents">Talents {split}</a>
            <a className="chip" href="#/advanced">{RACE_BY_ID[app.state.config.race]?.name} · {resolved.maxEnergy} energy</a>
          </div>
        </header>
        {page === 'timeline' && <TimelinePage app={app} resolved={resolved} />}
        {page === 'talents' && <TalentsPage app={app} />}
        {page === 'advanced' && <AdvancedPage app={app} resolved={resolved} />}
        <footer className="footer">
          Ability and talent data (costs, cooldowns, durations, talent trees and tooltips) come from Wowhead's WoW Forever data.
          <div style={{ marginTop: 6 }}>© 2026 Forever Opener. All rights reserved. World of Warcraft is a trademark of Blizzard Entertainment; this fan-made tool is not affiliated with Blizzard or Wowhead.</div>
          <div style={{ marginTop: 6 }}>
            <button type="button" className="link-btn" style={{ margin: 0 }} onClick={() => view.setMode('mobile')}>Switch to phone layout</button>
            {view.mode !== 'auto' && (
              <>
                {' · '}
                <button type="button" className="link-btn" style={{ margin: 0 }} onClick={() => view.setMode('auto')}>Choose layout automatically</button>
              </>
            )}
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}
