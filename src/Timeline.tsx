import { useMemo, useState } from 'react';
import { useStore, CARD_COLORS } from './store';
import { useT } from './i18n';
import { sortEvents, charactersOf, moveEvent, type TimeMode } from './order';
import { CardIcon } from './Icons';
import type { Card } from './types';

const NONE = '__none__';

export default function Timeline() {
  const t = useT();
  const doc = useStore((s) => s.doc);
  const mode = useStore((s) => s.timeMode);
  const hideEmpty = useStore((s) => s.hideEmptyLanes);
  const selection = useStore((s) => s.selection);
  const set = useStore((s) => s.set);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const events = useMemo(() => doc.cards.filter((c) => c.type === 'event'), [doc.cards]);
  const { placed, unplaced } = useMemo(() => sortEvents(events, mode), [events, mode]);
  const charsByEvent = useMemo(() => new Map(events.map((e) => [e.id, charactersOf(doc, e.id)])), [doc, events]);

  const lanes = useMemo(() => {
    const chars = doc.cards.filter((c) => c.type === 'character');
    const used = new Set([...charsByEvent.values()].flat());
    const list = chars.filter((c) => !hideEmpty || used.has(c.id)).map((c) => ({ id: c.id, title: c.title, image: c.image }));
    if (placed.some((e) => !(charsByEvent.get(e.id) || []).length)) list.push({ id: NONE, title: '', image: undefined });
    return list;
  }, [doc.cards, charsByEvent, hideEmpty, placed]);
  const laneIdx = new Map(lanes.map((l, i) => [l.id, i]));

  const drop = (beforeId: string | null | 'unplace') => {
    if (dragId) useStore.getState().mutate((d) => moveEvent(d, dragId, beforeId, mode));
    setDragId(null); setOver(null);
  };
  const dz = (key: string, beforeId: string | null | 'unplace') => ({
    onDragOver: (e: React.DragEvent) => { if (dragId) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== key) setOver(key); } },
    onDragLeave: () => { if (over === key) setOver(null); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); drop(beforeId); },
  });

  const block = (e: Card, laneId: string, compact = false) => (
    <div key={e.id + laneId}
      className={`tl-event reality-${e.reality || 'real'} ${selection?.id === e.id ? 'selected' : ''} ${dragId === e.id ? 'dragging' : ''} ${compact ? 'compact' : ''}`}
      style={{ ['--c' as any]: CARD_COLORS.event }}
      draggable
      onDragStart={(ev) => { ev.dataTransfer.setData('text/plain', e.id); ev.dataTransfer.effectAllowed = 'move'; setDragId(e.id); }}
      onDragEnd={() => { setDragId(null); setOver(null); }}
      onClick={() => set({ selection: { kind: 'card', id: e.id } })}
      title={t('dragToReorder')}
    >
      <div className="tl-title" dir="auto">{e.title || t('untitled')}</div>
      {!compact && (
        <div className="tl-meta">
          {e.timeLabel && <span dir="auto">{e.timeLabel}</span>}
          {e.reality !== 'real' && <span className={`badge reality ${e.reality}`}>{t(e.reality || 'real')}</span>}
        </div>
      )}
    </div>
  );

  // column headers: number or chapter
  const headerOf = (e: Card, i: number) => {
    if (mode === 'story') return { main: String(e.storyOrder ?? i + 1), sub: e.timeLabel || '' };
    return { main: `${t('chapter')} ${e.chapter}`, sub: '' };
  };

  const cols = placed.length;
  const gridStyle = { gridTemplateColumns: `var(--lane-w) repeat(${cols}, var(--col-w)) var(--end-w)`, gridTemplateRows: `auto repeat(${lanes.length}, var(--lane-h))` };

  return (
    <div className="timeline">
      <div className="tl-bar">
        <div className="seg">
          <button className={mode === 'story' ? 'on' : ''} onClick={() => set({ timeMode: 'story' as TimeMode })}>{t('storyTime')}</button>
          <button className={mode === 'chapter' ? 'on' : ''} onClick={() => set({ timeMode: 'chapter' as TimeMode })}>{t('chapterOrder')}</button>
        </div>
        <label className="tl-check"><input type="checkbox" checked={hideEmpty} onChange={(e) => set({ hideEmptyLanes: e.target.checked })} /> {t('hideEmpty')}</label>
        <span className="muted small">{t('dragToReorder')}</span>
        <span className="tl-legend">
          <span className="lg real">{t('real')}</span><span className="lg chip">{t('chip')}</span><span className="lg memory">{t('memory')}</span>
        </span>
      </div>

      {!events.length ? <div className="empty-hint static">{t('timelineEmpty')}</div> : (
        <div className="tl-scroll">
          <div className="tl-grid" style={gridStyle}>
            <div className="tl-corner" style={{ gridRow: 1, gridColumn: 1 }} />
            {placed.map((e, i) => {
              const h = headerOf(e, i);
              const prev = placed[i - 1];
              const newChapter = mode === 'chapter' && prev?.chapter !== e.chapter;
              return (
                <div key={'h' + e.id} className={`tl-head ${newChapter || mode === 'story' ? 'start' : 'cont'}`} style={{ gridRow: 1, gridColumn: i + 2 }}>
                  {(mode === 'story' || newChapter) && <><b>{h.main}</b>{h.sub && <span dir="auto">{h.sub}</span>}</>}
                </div>
              );
            })}
            <div className="tl-head end" style={{ gridRow: 1, gridColumn: cols + 2 }} />

            {lanes.map((l, r) => (
              <div key={'lane' + l.id} className={`tl-lane ${r % 2 ? 'odd' : ''}`} style={{ gridRow: r + 2, gridColumn: `1 / ${cols + 3}` }} />
            ))}
            {lanes.map((l, r) => (
              <div key={'label' + l.id} className="tl-label" style={{ gridRow: r + 2, gridColumn: 1 }}>
                {l.id === NONE ? <span className="muted">{t('noCharacter')}</span> : (
                  <button onClick={() => set({ selection: { kind: 'card', id: l.id } })} dir="auto">
                    {l.image ? <img src={l.image} alt="" /> : <span className="tl-avatar" style={{ color: CARD_COLORS.character }}><CardIcon type="character" size={16} /></span>}
                    <span>{l.title || t('untitled')}</span>
                  </button>
                )}
              </div>
            ))}

            {/* drop zones: before each column, and at the end */}
            {placed.map((e, i) => (
              <div key={'dz' + e.id} className={`tl-dz ${over === 'b' + e.id ? 'over' : ''} ${dragId ? 'active' : ''}`}
                style={{ gridRow: `1 / ${lanes.length + 2}`, gridColumn: i + 2 }} {...dz('b' + e.id, e.id)} />
            ))}
            <div className={`tl-dz end ${over === 'end' ? 'over' : ''} ${dragId ? 'active' : ''}`}
              style={{ gridRow: `1 / ${lanes.length + 2}`, gridColumn: cols + 2 }} {...dz('end', null)}>
              {dragId && <span>{t('dropHere')}</span>}
            </div>

            {placed.map((e, i) => {
              const ids = charsByEvent.get(e.id) || [];
              const rows = (ids.length ? ids : [NONE]).map((id) => laneIdx.get(id)).filter((x): x is number => x !== undefined).sort((a, b) => a - b);
              if (!rows.length) return null;
              const min = rows[0], max = rows[rows.length - 1];
              return [
                max > min && <div key={'span' + e.id} className={`tl-span reality-${e.reality || 'real'}`} style={{ gridRow: `${min + 2} / ${max + 3}`, gridColumn: i + 2 }} />,
                ...rows.map((r) => (
                  <div key={'cell' + e.id + r} className="tl-cell" style={{ gridRow: r + 2, gridColumn: i + 2 }}>
                    {block(e, lanes[r].id, rows.length > 1 && r !== min)}
                  </div>
                )),
              ];
            })}
          </div>
        </div>
      )}

      {unplaced.length > 0 && (
        <div className={`tl-tray ${over === 'tray' ? 'over' : ''}`} {...dz('tray', 'unplace')}>
          <div className="tl-tray-head"><b>{t('unplaced')}</b> <span className="muted small">({unplaced.length}) · {t('unplacedHint')}</span></div>
          <div className="tl-tray-items">{unplaced.map((e) => block(e, 'tray'))}</div>
        </div>
      )}
      {!unplaced.length && dragId && (
        <div className={`tl-tray drop-only ${over === 'tray' ? 'over' : ''}`} {...dz('tray', 'unplace')}>{t('unplaced')}</div>
      )}
    </div>
  );
}
