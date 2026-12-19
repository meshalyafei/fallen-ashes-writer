import { useEffect, useState } from 'react';
import { useT } from './i18n';
import { useStore } from './store';
import { listSnapshots, restoreSnapshot, type Snapshot } from './persist';

export default function RestoreDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const [snaps, setSnaps] = useState<Snapshot[] | null>(null);
  useEffect(() => { listSnapshots().then(setSnaps); }, []);
  const fmt = (n: number) => new Date(n).toLocaleString(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{t('restorePoints').replace('…', '')}</h3><button className="icon-btn" onClick={onClose}>×</button></div>
        <p className="muted small">{t('restoreInfo')}</p>
        <div className="snap-list">
          {snaps && !snaps.length && <p className="muted">{t('noRestore')}</p>}
          {snaps?.map((s) => (
            <div key={s.id} className="snap">
              <div><b>{fmt(s.at)}</b><div className="muted small">{s.cards} {t('cards')} · {s.links} {t('lines')}</div></div>
              <button className="btn" onClick={async () => { if (confirm(t('confirmRestore'))) { await restoreSnapshot(s); onClose(); } }}>{t('restore')}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
