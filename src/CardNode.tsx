import { memo } from 'react';
import { Handle, Position, useConnection, type NodeProps } from '@xyflow/react';
import { useStore, CARD_COLORS } from './store';
import { useT } from './i18n';
import { CardIcon } from './Icons';

function CardNode({ id, selected }: NodeProps) {
  const t = useT();
  const card = useStore((s) => s.doc.cards.find((c) => c.id === id));
  const lang = useStore((s) => s.lang);
  const extra = useStore((s) => {
    const c = s.doc.cards.find((x) => x.id === id);
    if (c?.type !== 'event') return '';
    const place = s.doc.links.find((l) => l.typeId === 'loc' && l.source === id);
    const placeName = place ? s.doc.cards.find((x) => x.id === place.target)?.title : '';
    const chars = s.doc.links.filter((l) => l.typeId === 'part' && (l.target === id || l.source === id))
      .map((l) => s.doc.cards.find((x) => x.id === (l.source === id ? l.target : l.source))?.title).filter(Boolean);
    return JSON.stringify([placeName || '', chars]);
  });
  const connection = useConnection();
  if (!card) return null;
  const isTarget = connection.inProgress && connection.fromNode?.id !== id;
  const [placeName, chars] = extra ? (JSON.parse(extra) as [string, string[]]) : ['', []];
  const plain = (card.story || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  return (
    <div
      className={`card card-${card.type} ${card.type === 'event' ? 'reality-' + (card.reality || 'real') : ''} ${selected ? 'selected' : ''} ${isTarget ? 'drop-target' : ''}`}
      style={{ ['--c' as any]: CARD_COLORS[card.type] }}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <Handle type="source" position={Position.Top} className="connect-dot" title={t('dragHint')} />
      {isTarget && <Handle type="target" position={Position.Top} className="full-target" isConnectableStart={false} />}
      <div className="card-head">
        <span className="card-icon"><CardIcon type={card.type} size={14} /></span>
        <span className="card-kind">{t(card.type)}</span>
        {card.type === 'event' && card.chapter != null && <span className="chip-num">{t('chapter')} {card.chapter}</span>}
      </div>
      <div className="card-body">
        {card.type === 'character' && card.image && <img className="avatar" src={card.image} alt="" draggable={false} />}
        <div className="card-text">
          <div className="card-title" dir="auto">{card.title || <span className="muted">{t('untitled')}</span>}</div>
          {card.desc && <div className="card-desc" dir="auto">{card.desc}</div>}
          {card.type === 'character' && !card.desc && plain && <div className="card-desc" dir="auto">{plain.slice(0, 90)}</div>}
        </div>
      </div>
      {card.type === 'event' && (
        <div className="card-foot">
          <span className={`badge status-${card.status}`}>{t(card.status || 'idea')}</span>
          {card.reality !== 'real' && <span className={`badge reality ${card.reality}`}>{t(card.reality || 'real')}</span>}
          {placeName && <span className="badge place">⌖ {placeName}</span>}
          {chars.length > 0 && <div className="card-chars" dir="auto">{chars.join('، ')}</div>}
        </div>
      )}
    </div>
  );
}
export default memo(CardNode);
