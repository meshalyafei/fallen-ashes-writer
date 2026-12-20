import { useMemo } from 'react';
import { useStore, CARD_COLORS } from './store';
import { useT } from './i18n';
import { sortEvents, eventsOf } from './order';
import { CardIcon } from './Icons';

/** All events a character takes part in, in order, with what each event means for them. */
export default function Storyline({ charId }: { charId: string }) {
  const t = useT();
  const doc = useStore((s) => s.doc);
  const mode = useStore((s) => s.timeMode);
  const set = useStore((s) => s.set);
  const { placed, unplaced } = useMemo(() => sortEvents(eventsOf(doc, charId), mode), [doc, charId, mode]);
  const all = [...placed, ...unplaced];
  const placeOf = (id: string) => {
    const l = doc.links.find((x) => x.typeId === 'loc' && x.source === id);
    return l ? doc.cards.find((c) => c.id === l.target)?.title : '';
  };
  const partLink = (id: string) => doc.links.find((l) => l.typeId === 'part' && ((l.source === charId && l.target === id) || (l.target === charId && l.source === id)));

  return (
    <div className="storyline">
      <div className="storyline-head">
        <span className="field-label">{t('storyline')} <span className="muted">({all.length})</span></span>
        <div className="seg small-seg">
          <button className={mode === 'story' ? 'on' : ''} onClick={() => set({ timeMode: 'story' })}>{t('storyTime')}</button>
          <button className={mode === 'chapter' ? 'on' : ''} onClick={() => set({ timeMode: 'chapter' })}>{t('chapterOrder')}</button>
        </div>
      </div>
      {!all.length && <p className="muted small">{t('noStoryline')}</p>}
      <ol className="sl-list">
        {all.map((e) => {
          const n = mode === 'story' ? e.storyOrder : e.chapter;
          const link = partLink(e.id);
          const place = placeOf(e.id);
          return (
            <li key={e.id} className={`sl-item reality-${e.reality || 'real'}`} style={{ ['--c' as any]: CARD_COLORS.event }}>
              <span className="sl-num">{n != null ? (mode === 'chapter' ? `${t('chapter')} ${n}` : n) : '—'}</span>
              <div className="sl-body">
                <button className="sl-title" dir="auto" onClick={() => set({ selection: { kind: 'card', id: e.id }, fullPage: false })}>
                  <CardIcon type="event" size={13} /> {e.title || t('untitled')}
                </button>
                <div className="sl-meta">
                  {e.timeLabel && <span dir="auto">{e.timeLabel}</span>}
                  {place && <span>⌖ {place}</span>}
                  {e.reality !== 'real' && <span className={`badge reality ${e.reality}`}>{t(e.reality || 'real')}</span>}
                  <span className={`badge status-${e.status}`}>{t(e.status || 'idea')}</span>
                </div>
                {link && (
                  <textarea className="sl-note" dir="auto" rows={1} placeholder={t('meaning')} value={link.note}
                    onChange={(ev) => useStore.getState().updateLink(link.id, { note: ev.target.value })} />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
