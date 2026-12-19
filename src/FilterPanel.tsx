import { useState } from 'react';
import { useStore, CARD_COLORS, lineTypeName } from './store';
import { useT } from './i18n';
import { CardIcon, Icon } from './Icons';
import { LineSwatch } from './SidePanel';
import { CARD_TYPES, type LineStyle, type LineType } from './types';

const PALETTE = ['#c0612b', '#2d7f90', '#a63d40', '#4f7a3a', '#b8862b', '#5b5f9e', '#8a4f9e', '#3b6fb6', '#6d6a63', '#c2417a'];

export default function FilterPanel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const st = useStore.getState();
  const doc = useStore((s) => s.doc);
  const [editing, setEditing] = useState<LineType | 'new' | null>(null);
  const counts = (type: string) => doc.cards.filter((c) => c.type === type).length;
  const lcount = (id: string) => doc.links.filter((l) => l.typeId === id).length;

  return (
    <div className="filter-panel">
      <div className="panel-head">
        <b>{t('filters')}</b>
        <div className="spacer" />
        <button className="link-btn small" onClick={() => st.showAll()}>{t('showAll')}</button>
        <button className="icon-btn" onClick={onClose}><Icon.close /></button>
      </div>
      <div className="fp-sec">{t('cardTypes')}</div>
      {CARD_TYPES.map((ct) => (
        <label key={ct} className="fp-row">
          <input type="checkbox" checked={doc.filters.cards[ct] !== false} onChange={(e) => st.setCardFilter(ct, e.target.checked)} />
          <span style={{ color: CARD_COLORS[ct], display: 'inline-flex' }}><CardIcon type={ct} /></span>
          <span className="grow">{t(({ character: 'characters', event: 'events', place: 'places', thing: 'things' } as const)[ct])}</span>
          <span className="muted small">{counts(ct)}</span>
        </label>
      ))}
      <div className="fp-sec">{t('lineTypes')}</div>
      {doc.lineTypes.map((lt) => (
        <div key={lt.id} className="fp-row">
          <input type="checkbox" checked={doc.filters.lines[lt.id] !== false} onChange={(e) => st.setLineFilter(lt.id, e.target.checked)} />
          <LineSwatch color={lt.color} style={lt.style} arrow={lt.arrow} />
          <span className="grow">{lineTypeName(lt, t)}</span>
          <span className="muted small">{lcount(lt.id)}</span>
          <button className="link-btn small" onClick={() => st.onlyLine(lt.id)}>{t('only')}</button>
          <button className="link-btn small" onClick={() => setEditing(lt)}>{t('edit')}</button>
        </div>
      ))}
      {editing ? (
        <LineTypeForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      ) : (
        <button className="btn add-type" onClick={() => setEditing('new')}><Icon.plus /> {t('newLineType')}</button>
      )}
    </div>
  );
}

function LineTypeForm({ initial, onDone }: { initial: LineType | null; onDone: () => void }) {
  const t = useT();
  const st = useStore.getState();
  const [name, setName] = useState(initial ? lineTypeName(initial, t) : '');
  const [color, setColor] = useState(initial?.color || PALETTE[6]);
  const [style, setStyle] = useState<LineStyle>(initial?.style || 'solid');
  const [arrow, setArrow] = useState(initial?.arrow ?? false);
  const save = () => {
    if (!name.trim()) return;
    const builtinName = initial?.builtin && name === lineTypeName({ ...initial, name: '' }, t) ? '' : name.trim();
    if (initial) st.updateLineType(initial.id, { name: builtinName, color, style, arrow });
    else st.addLineType({ name: name.trim(), color, style, arrow });
    onDone();
  };
  return (
    <div className="lt-form">
      <div className="fp-sec">{initial ? t('edit') : t('newLineType')}</div>
      <input dir="auto" value={name} placeholder={t('lineName')} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      <div className="field-label">{t('color')}</div>
      <div className="palette">
        {PALETTE.map((c) => <button key={c} className={`pal ${c === color ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />)}
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      <div className="field-label">{t('style')}</div>
      <div className="seg">
        {(['solid', 'dashed', 'dotted'] as LineStyle[]).map((s) => (
          <button key={s} className={style === s ? 'on' : ''} onClick={() => setStyle(s)}><LineSwatch color={color} style={s} /> {t(s)}</button>
        ))}
      </div>
      <label className="fp-row"><input type="checkbox" checked={arrow} onChange={(e) => setArrow(e.target.checked)} /> {t('arrow')}</label>
      <div className="lt-actions">
        <button className="btn primary" onClick={save}>{t('save')}</button>
        <button className="btn" onClick={onDone}>{t('cancel')}</button>
        <div className="spacer" />
        {initial && !initial.builtin && (
          <button className="btn danger" onClick={() => { if (confirm(t('confirmDeleteType'))) { st.deleteLineType(initial.id); onDone(); } }}><Icon.trash /></button>
        )}
      </div>
    </div>
  );
}
