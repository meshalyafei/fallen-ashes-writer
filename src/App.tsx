import { useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { useStore } from './store';
import { useT } from './i18n';
import Board from './Board';
import Timeline from './Timeline';
import MapView from './MapView';
import Toolbar from './Toolbar';
import SidePanel from './SidePanel';
import FilterPanel from './FilterPanel';
import { reconnect, fsSupported } from './persist';

export default function App() {
  const lang = useStore((s) => s.lang);
  const theme = useStore((s) => s.theme);
  const needsReconnect = useStore((s) => s.needsReconnect);
  const fileName = useStore((s) => s.fileName);
  const view = useStore((s) => s.view);
  const t = useT();
  const [showFilters, setShowFilters] = useState(false);
  const [dismissFs, setDismissFs] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
    document.title = t('appTitle');
  }, [lang, theme]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const st = useStore.getState();
      if (st.fullPage) st.set({ fullPage: false });
      else if (st.selection) st.set({ selection: null });
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <ReactFlowProvider>
      <div className="app">
        <Toolbar onToggleFilters={() => setShowFilters((v) => !v)} filtersOpen={showFilters} />
        {needsReconnect && (
          <button className="banner warn" onClick={() => reconnect()}>
            <strong>{t('reconnect')}</strong> <span className="muted">({fileName}) · {t('reconnectInfo')}</span>
          </button>
        )}
        {!fsSupported && !dismissFs && (
          <div className="banner"><span>{t('noFsApi')}</span><button className="icon-btn" onClick={() => setDismissFs(true)}>×</button></div>
        )}
        <div className="main">
          {view === 'board' ? <Board /> : view === 'timeline' ? <Timeline /> : <MapView />}
          {showFilters && view === 'board' && <FilterPanel onClose={() => setShowFilters(false)} />}
          <SidePanel />
        </div>
      </div>
    </ReactFlowProvider>
  );
}
