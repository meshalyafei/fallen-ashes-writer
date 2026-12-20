import { useMemo, useRef } from 'react';
import { useStore, CARD_COLORS, lineTypeName } from './store';
import { useT } from './i18n';
import { CardIcon, Icon } from './Icons';
import RichEditor from './RichEditor';
import Storyline from './Storyline';
import type { Card, Link, Reality, Status } from './types';

export default function SidePanel() {
  const sel = useStore((s) => s.selection);
  const full = useStore((s) => s.fullPage);
  const card = useStore((s) => (sel?.kind === 'card' ? s.doc.cards.find((c) => c.id === sel.id) : undefined));
  const link = useStore((s) => (sel?.kind === 'link' ? s.doc.links.find((l) => l.id === sel.id) : undefined));
  if (!card && !link) return null;
  return (
    <aside className={`panel ${full && card ? 'full' : ''}`}>
      {card && <CardEditor key={card.id} card={card} full={full} />}
      {link && <LinkEditor key={link.id} link={link} />}
    </aside>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} type="button" className={`seg-${o.v} ${value === o.v ? 'on' : ''}`} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

function resizeImage(file: File, max = 512): Promise<string> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
      res(cv.toDataURL('image/jpeg', 0.86));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

function CardEditor({ card, full }: { card: Card; full: boolean }) {
  const t = useT();
  const st = useStore.getState();
  const up = (p: Partial<Card>) => st.updateCard(card.id, p);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleLabel = card.type === 'event' ? t('title') : t('name');

  return (
    <div className="panel-inner" style={{ ['--c' as any]: CARD_COLORS[card.type] }}>
      <div className="panel-head">
        <span className="kind-tag"><CardIcon type={card.type} /> {t(card.type)}</span>
        <div className="spacer" />
        {card.type === 'character' && (
          <button className="icon-btn" title={full ? t('sidePanel') : t('fullPage')} onClick={() => st.set({ fullPage: !full })}>
            {full ? <Icon.shrink /> : <Icon.expand />}
          </button>
        )}
        <button className="icon-btn" title={t('close')} onClick={() => st.set({ selection: null, fullPage: false })}><Icon.close /></button>
      </div>
      <div className="panel-scroll">
        <div className="panel-content">
          <div className="title-row">
            {card.type === 'character' && (
              <div className="avatar-edit" onClick={() => fileRef.current?.click()} title={card.image ? t('picture') : t('addPicture')}>
                {card.image ? <img src={card.image} alt="" /> : <CardIcon type="character" size={30} />}
              </div>
            )}
            <div className="grow">
              <input className="title-input" dir="auto" value={card.title} placeholder={titleLabel} autoFocus={!card.title}
                onChange={(e) => up({ title: e.target.value })} />
              {card.type !== 'event' && (
                <input className="desc-input" dir="auto" value={card.desc} placeholder={t('shortDesc')} onChange={(e) => up({ desc: e.target.value })} />
              )}
            </div>
          </div>
          {card.type === 'character' && (
            <>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (f) up({ image: await resizeImage(f) });
              }} />
              {card.image && <button className="link-btn small" onClick={() => up({ image: undefined })}>{t('removePicture')}</button>}
              <div className={full ? 'char-page' : ''}>
                <div className="char-story">
                  <div className="field-label">{t('story')}</div>
                  <RichEditor docKey={card.id} value={card.story || ''} placeholder={t('storyPlaceholder')} onChange={(html) => useStore.getState().updateCard(card.id, { story: html })} />
                </div>
                <aside className="char-side"><Storyline charId={card.id} /></aside>
              </div>
            </>
          )}
          {card.type === 'event' && <EventFields card={card} up={up} />}
          {(card.type === 'place' || card.type === 'thing') && (
            <>
              <div className="field-label">{t('description')}</div>
              <RichEditor docKey={card.id} value={card.story || ''} placeholder={t('description')} onChange={(html) => useStore.getState().updateCard(card.id, { story: html })} />
            </>
          )}
          {card.type === 'place' && (
            <>
              <div className="field-label">{t('mapPos')}</div>
              <div className="map-pos">
                <span className={card.mapX != null ? 'ok' : 'muted'}>{card.mapX != null ? `⌖ ${t('onMap')}` : t('notOnMap')}</span>
                <button className="link-btn small" onClick={() => st.set({ view: 'map' })}>{t('showOnMap')}</button>
                {card.mapX != null && <button className="link-btn small" onClick={() => up({ mapX: null, mapY: null })}>{t('removeFromMap')}</button>}
              </div>
            </>
          )}
          <Connections cardId={card.id} />
          <div className="danger-zone">
            <button className="btn danger" onClick={() => { if (confirm(t('confirmDeleteCard'))) st.deleteCard(card.id); }}><Icon.trash /> {t('deleteCard')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EventFields({ card, up }: { card: Card; up: (p: Partial<Card>) => void }) {
  const t = useT();
  const st = useStore.getState();
  const allCards = useStore((s) => s.doc.cards);
  const places = useMemo(() => allCards.filter((c) => c.type === 'place'), [allCards]);
  const chars = useMemo(() => allCards.filter((c) => c.type === 'character'), [allCards]);
  const placeLink = useStore((s) => s.doc.links.find((l) => l.typeId === 'loc' && l.source === card.id));
  const involvedIds = useStore((s) => s.doc.links.filter((l) => l.typeId === 'part' && (l.target === card.id || l.source === card.id)).map((l) => (l.source === card.id ? l.target : l.source)).join(','));
  const involved = involvedIds ? involvedIds.split(',') : [];
  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  return (
    <div className="fields">
      <label className="field">
        <span className="field-label">{t('placeField')}</span>
        <select value={placeLink?.target || ''} onChange={(e) => st.setEventPlace(card.id, e.target.value || null)}>
          <option value="">{t('noPlace')}</option>
          {places.map((p) => <option key={p.id} value={p.id}>{p.title || t('untitled')}</option>)}
        </select>
      </label>
      <div className="field">
        <span className="field-label">{t('involved')}</span>
        <div className="chips">
          {involved.map((id) => {
            const c = chars.find((x) => x.id === id);
            if (!c) return null;
            return (
              <span key={id} className="chip-person">
                <button className="link-btn" onClick={() => st.set({ selection: { kind: 'card', id } })}>{c.title || t('untitled')}</button>
                <button className="x" onClick={() => st.toggleEventCharacter(card.id, id, false)}>×</button>
              </span>
            );
          })}
          <select className="add-select" value="" onChange={(e) => { if (e.target.value) st.toggleEventCharacter(card.id, e.target.value, true); }}>
            <option value="">{t('addCharacter')}</option>
            {chars.filter((c) => !involved.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.title || t('untitled')}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <span className="field-label">{t('status')}</span>
        <Seg<Status> value={card.status || 'idea'} onChange={(v) => up({ status: v })}
          options={[{ v: 'idea', label: t('idea') }, { v: 'draft', label: t('draft') }, { v: 'done', label: t('done') }]} />
      </div>
      <div className="field">
        <span className="field-label">{t('reality')}</span>
        <Seg<Reality> value={card.reality || 'real'} onChange={(v) => up({ reality: v })}
          options={[{ v: 'real', label: t('real') }, { v: 'chip', label: t('chip') }, { v: 'memory', label: t('memory') }]} />
      </div>
      <div className="row2">
        <label className="field">
          <span className="field-label">{t('chapter')}</span>
          <input type="number" min={0} value={card.chapter ?? ''} onChange={(e) => up({ chapter: num(e.target.value) })} />
        </label>
        <label className="field">
          <span className="field-label">{t('storyOrder')}</span>
          <input type="number" value={card.storyOrder ?? ''} onChange={(e) => up({ storyOrder: num(e.target.value) })} />
        </label>
      </div>
      <label className="field">
        <span className="field-label">{t('timeLabel')}</span>
        <input dir="auto" value={card.timeLabel || ''} placeholder={t('timeLabelPh')} onChange={(e) => up({ timeLabel: e.target.value })} />
      </label>
      <label className="field">
        <span className="field-label">{t('notes')}</span>
        <textarea dir="auto" rows={4} value={card.notes || ''} placeholder={t('notesPh')} onChange={(e) => up({ notes: e.target.value })} />
      </label>
    </div>
  );
}

function LineSwatch({ color, style, arrow }: { color: string; style: string; arrow?: boolean }) {
  return (
    <svg width="36" height="12" className="swatch" style={{ flex: 'none' }}>
      <line x1="2" y1="6" x2={arrow ? 28 : 34} y2="6" stroke={color} strokeWidth="2.5" strokeLinecap="round"
        strokeDasharray={style === 'dashed' ? '7 5' : style === 'dotted' ? '1 5' : undefined} />
      {arrow && <path d="M27,1 L35,6 L27,11 z" fill={color} />}
    </svg>
  );
}
export { LineSwatch };

function Connections({ cardId }: { cardId: string }) {
  const t = useT();
  const doc = useStore((s) => s.doc);
  const mine = doc.links.filter((l) => l.source === cardId || l.target === cardId);
  return (
    <div className="connections">
      <div className="field-label">{t('connections')} <span className="muted">({mine.length})</span></div>
      {!mine.length && <p className="muted small">{t('noConnections')}</p>}
      {mine.map((l) => {
        const lt = doc.lineTypes.find((x) => x.id === l.typeId)!;
        const otherId = l.source === cardId ? l.target : l.source;
        const other = doc.cards.find((c) => c.id === otherId);
        return (
          <button key={l.id} className="conn-row" onClick={() => useStore.getState().set({ selection: { kind: 'link', id: l.id } })}>
            <LineSwatch color={lt.color} style={lt.style} arrow={lt.arrow} />
            <span className="conn-type">{lineTypeName(lt, t)}</span>
            <span className="conn-other" dir="auto">{other?.title || t('untitled')}</span>
            {l.label && <span className="conn-label" dir="auto">«{l.label}»</span>}
          </button>
        );
      })}
    </div>
  );
}

function LinkEditor({ link }: { link: Link }) {
  const t = useT();
  const st = useStore.getState();
  const lineTypes = useStore((s) => s.doc.lineTypes);
  const src = useStore((s) => s.doc.cards.find((c) => c.id === link.source));
  const tgt = useStore((s) => s.doc.cards.find((c) => c.id === link.target));
  const lt = lineTypes.find((l) => l.id === link.typeId)!;
  const cardBtn = (c?: Card) => c && (
    <button className="card-chip" style={{ ['--c' as any]: CARD_COLORS[c.type] }} onClick={() => st.set({ selection: { kind: 'card', id: c.id } })}>
      <CardIcon type={c.type} size={13} /> {c.title || t('untitled')}
    </button>
  );
  return (
    <div className="panel-inner" style={{ ['--c' as any]: lt.color }}>
      <div className="panel-head">
        <span className="kind-tag"><LineSwatch color={lt.color} style={lt.style} arrow={lt.arrow} /> {t('line')}</span>
        <div className="spacer" />
        <button className="icon-btn" title={t('close')} onClick={() => st.set({ selection: null })}><Icon.close /></button>
      </div>
      <div className="panel-scroll"><div className="panel-content">
        <div className="link-ends">
          <div><span className="field-label">{t('from')}</span>{cardBtn(src)}</div>
          <button className="icon-btn" title={t('swap')} onClick={() => st.updateLink(link.id, { source: link.target, target: link.source })}><Icon.swap /></button>
          <div><span className="field-label">{t('to')}</span>{cardBtn(tgt)}</div>
        </div>
        <label className="field">
          <span className="field-label">{t('lineType')}</span>
          <select value={link.typeId} onChange={(e) => st.updateLink(link.id, { typeId: e.target.value })}>
            {lineTypes.map((x) => <option key={x.id} value={x.id}>{lineTypeName(x, t)}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">{t('label')}</span>
          <input dir="auto" value={link.label} placeholder={t('labelPh')} autoFocus onChange={(e) => st.updateLink(link.id, { label: e.target.value })} />
        </label>
        <label className="field">
          <span className="field-label">{t('note')}</span>
          <textarea dir="auto" rows={6} value={link.note} onChange={(e) => st.updateLink(link.id, { note: e.target.value })} />
        </label>
        <div className="danger-zone">
          <button className="btn danger" onClick={() => { if (confirm(t('confirmDeleteLine'))) st.deleteLink(link.id); }}><Icon.trash /> {t('deleteLine')}</button>
        </div>
      </div></div>
    </div>
  );
}
