import { useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useStore } from './store';
import { useT } from './i18n';
import { CardIcon, Icon } from './Icons';
import { CARD_TYPES, type CardType } from './types';
import { linkFile, openFile, exportBackup, importBackup, unlinkFile, fsSupported } from './persist';
import RestoreDialog from './RestoreDialog';

export default function Toolbar({ onToggleFilters, filtersOpen }: { onToggleFilters: () => void; filtersOpen: boolean }) {
  const t = useT();
  const s = useStore();
  const rf = useReactFlow();
  const [menu, setMenu] = useState(false);
  const [restore, setRestore] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menu]);

  const addAtCenter = (type: CardType) => {
    const el = document.querySelector('.board') as HTMLElement | null;
    let p = { x: 0, y: 0 };
    if (el) {
      const r = el.getBoundingClientRect();
      p = rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    } else {
      try { const vp = JSON.parse(localStorage.getItem('ashes-viewport') || 'null'); if (vp) p = { x: (innerWidth / 2 - vp.x) / vp.zoom, y: (innerHeight / 2 - vp.y) / vp.zoom }; } catch { /* ignore */ }
    }
    const spot = freeSpot(p.x - 115, p.y - 45, useStore.getState().doc.cards);
    const id = s.addCard(type, spot.x, spot.y);
    s.set({ selection: { kind: 'card', id } });
  };
  const newKey = { character: 'newCharacter', event: 'newEvent', place: 'newPlace', thing: 'newThing' } as const;
  const statusText = { saved: t('saved'), saving: t('saving'), browser: t('savedBrowser'), error: t('saveError') }[s.saveStatus];

  return (
    <header className="toolbar">
      <div className="brand">
        <div className="brand-title">{t('appTitle')}</div>
        <div className="brand-sub">{t('appSub')}</div>
      </div>
      <div className="view-switch">
        <button className={s.view === 'board' ? 'on' : ''} onClick={() => s.set({ view: 'board' })}>{t('board')}</button>
        <button className={s.view === 'timeline' ? 'on' : ''} onClick={() => s.set({ view: 'timeline' })}>{t('timeline')}</button>
        <button className={s.view === 'map' ? 'on' : ''} onClick={() => s.set({ view: 'map' })}>{t('map')}</button>
      </div>
      <div className="add-group">
        {CARD_TYPES.map((ct) => (
          <button key={ct} className={`add-btn add-${ct}`} onClick={() => addAtCenter(ct)} title={t(newKey[ct])}>
            <CardIcon type={ct} /> <span>{t(newKey[ct])}</span>
          </button>
        ))}
      </div>
      <div className="spacer" />
      <span className={`save-status st-${s.saveStatus}`} title={s.fileName ? `${t('fileLinked')} ${s.fileName}` : ''}>
        <span className="dot" /> {statusText}
      </span>
      {s.view === 'board' && <button className={`tool-btn ${filtersOpen ? 'on' : ''}`} onClick={onToggleFilters}><Icon.filter /> <span>{t('filters')}</span></button>}
      <div className="menu-wrap" ref={menuRef}>
        <button className="tool-btn" onClick={() => setMenu((v) => !v)}><Icon.file /> <span>{t('file')}</span></button>
        {menu && (
          <div className="menu">
            {s.fileName && <div className="menu-info">{t('fileLinked')}<br /><b>{s.fileName}</b></div>}
            {fsSupported && <button onClick={() => { setMenu(false); linkFile(); }}>{t('linkFile')}</button>}
            {fsSupported && <button onClick={() => { setMenu(false); openFile(); }}>{t('openFile')}</button>}
            {s.fileName && <button className="subtle" onClick={() => { setMenu(false); unlinkFile(); }}>✕ {s.fileName}</button>}
            <hr />
            <button onClick={() => { setMenu(false); exportBackup(); }}>{t('exportBackup')}</button>
            <button onClick={() => { setMenu(false); fileInput.current?.click(); }}>{t('importBackup')}</button>
            <hr />
            <button onClick={() => { setMenu(false); setRestore(true); }}>{t('restorePoints')}</button>
          </div>
        )}
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (f) importBackup(f);
        }} />
      </div>
      <button className="tool-btn" onClick={() => s.set({ theme: s.theme === 'light' ? 'dark' : 'light' })} title={t('theme')}>
        {s.theme === 'light' ? <Icon.moon /> : <Icon.sun />}
      </button>
      <button className="tool-btn lang" onClick={() => s.set({ lang: s.lang === 'ar' ? 'en' : 'ar' })}><Icon.globe /> <span>{t('language')}</span></button>
      {restore && <RestoreDialog onClose={() => setRestore(false)} />}
    </header>
  );
}

/** Find a place near (x,y) that does not cover another card. */
function freeSpot(x: number, y: number, cards: { x: number; y: number }[]) {
  const W = 250, H = 130;
  const free = (px: number, py: number) => cards.every((c) => Math.abs(c.x - px) > W || Math.abs(c.y - py) > H);
  for (let ring = 0; ring < 12; ring++) {
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      const px = Math.round(x + i * W), py = Math.round(y + j * H);
      if (free(px, py)) return { x: px, y: py };
    }
  }
  return { x, y };
}
