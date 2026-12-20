import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, CARD_COLORS } from './store';
import { useT } from './i18n';
import { sortEvents, eventsOf } from './order';
import { CardIcon, Icon } from './Icons';
import type { Card, NovelDoc } from './types';

export const JOURNEY_COLORS = ['#b5532a', '#2d7f90', '#8a4f9e', '#4f7a3a', '#a8781c', '#3b6fb6', '#c2417a', '#5e5048'];
type VP = { x: number; y: number; k: number };

function readImage(file: File): Promise<{ image: string; w: number; h: number }> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const image = String(fr.result);
      const img = new Image();
      img.onload = () => res({ image, w: img.naturalWidth || 2000, h: img.naturalHeight || 1300 });
      img.onerror = rej;
      img.src = image;
    };
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

/** The places a character visits, in the order of their events. */
export function journeyOf(doc: NovelDoc, charId: string, mode: 'story' | 'chapter') {
  const { placed, unplaced } = sortEvents(eventsOf(doc, charId), mode);
  const pts: { place: Card; event: Card }[] = [];
  for (const e of [...placed, ...unplaced]) {
    const l = doc.links.find((x) => x.typeId === 'loc' && x.source === e.id);
    const p = l && doc.cards.find((c) => c.id === l.target);
    if (!p || p.mapX == null || p.mapY == null) continue;
    if (pts.length && pts[pts.length - 1].place.id === p.id) continue;
    pts.push({ place: p, event: e });
  }
  return pts;
}

export default function MapView() {
  const t = useT();
  const doc = useStore((s) => s.doc);
  const mode = useStore((s) => s.timeMode);
  const journeys = useStore((s) => s.journeys);
  const selection = useStore((s) => s.selection);
  const set = useStore((s) => s.set);
  const lang = useStore((s) => s.lang);
  const map = doc.map;
  const wrap = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [vp, setVp] = useState<VP>({ x: 0, y: 0, k: 1 });
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [placing, setPlacing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragPin, setDragPin] = useState<{ id: string; fx: number; fy: number } | null>(null);
  const pan = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean } | null>(null);

  const places = useMemo(() => doc.cards.filter((c) => c.type === 'place'), [doc.cards]);
  const chars = useMemo(() => doc.cards.filter((c) => c.type === 'character'), [doc.cards]);
  const onMap = places.filter((p) => p.mapX != null && p.mapY != null);
  const offMap = places.filter((p) => p.mapX == null || p.mapY == null);

  const fit = useCallback(() => {
    if (!map || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const k = Math.min(r.width / map.w, r.height / map.h) * 0.96;
    setVp({ k, x: (r.width - map.w * k) / 2, y: (r.height - map.h * k) / 2 });
  }, [map?.w, map?.h]);

  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: r.width, h: r.height }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  useEffect(() => { fit(); }, [map?.image, fit]);

  // wheel zoom around the mouse
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      setVp((v) => {
        const k = Math.min(8, Math.max(0.05, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [map]);

  const toFrac = (clientX: number, clientY: number) => {
    const r = wrap.current!.getBoundingClientRect();
    return { fx: (clientX - r.left - vp.x) / (vp.k * map!.w), fy: (clientY - r.top - vp.y) / (vp.k * map!.h) };
  };
  const toScreen = (fx: number, fy: number) => ({ x: vp.x + fx * map!.w * vp.k, y: vp.y + fy * map!.h * vp.k });

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    pan.current = { sx: e.clientX, sy: e.clientY, x: vp.x, y: vp.y, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (dragPin) { const f = toFrac(e.clientX, e.clientY); setDragPin({ ...dragPin, fx: f.fx, fy: f.fy }); return; }
    const p = pan.current; if (!p) return;
    const dx = e.clientX - p.sx, dy = e.clientY - p.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) p.moved = true;
    if (p.moved) setVp((v) => ({ ...v, x: p.x + dx, y: p.y + dy }));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (dragPin) {
      const clamp = (n: number) => Math.min(1, Math.max(0, n));
      useStore.getState().updateCard(dragPin.id, { mapX: clamp(dragPin.fx), mapY: clamp(dragPin.fy) });
      setDragPin(null); pan.current = null; return;
    }
    const p = pan.current; pan.current = null;
    if (p && !p.moved && placing) {
      const f = toFrac(e.clientX, e.clientY);
      if (f.fx >= 0 && f.fx <= 1 && f.fy >= 0 && f.fy <= 1) {
        useStore.getState().updateCard(placing, { mapX: f.fx, mapY: f.fy });
        setPlacing(null);
      }
    } else if (p && !p.moved) set({ selection: null });
  };

  const upload = async (f?: File) => {
    if (!f) return;
    if (f.size > 40 * 1024 * 1024) { alert(t('mapTooBig')); return; }
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    let m;
    try {
      setBusy(true);
      m = isPdf ? await (await import('./pdfMap')).pdfToImage(f) : await readImage(f);
    } catch (e) { console.error(e); alert(t('mapFailed')); return; } finally { setBusy(false); }
    useStore.getState().mutate((d) => ({ ...d, map: { ...m, name: f.name } }));
  };

  const eventsAt = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of doc.links) if (l.typeId === 'loc') m.set(l.target, (m.get(l.target) || 0) + 1);
    return m;
  }, [doc.links]);

  const toggleJourney = (id: string) => set({ journeys: journeys.includes(id) ? journeys.filter((x) => x !== id) : [...journeys, id] });
  const colorOf = (id: string) => JOURNEY_COLORS[Math.max(0, chars.findIndex((c) => c.id === id)) % JOURNEY_COLORS.length];

  const posOf = (p: Card) => (dragPin?.id === p.id ? { fx: dragPin.fx, fy: dragPin.fy } : { fx: p.mapX!, fy: p.mapY! });

  return (
    <div className="mapview">
      <aside className="map-side" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="ms-sec">
          <button className="btn primary wide" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? t('mapLoading') : map ? t('replaceMap') : t('uploadMap')}</button>
          {map && <button className="link-btn small" onClick={() => { if (confirm(t('confirmRemoveMap'))) useStore.getState().mutate((d) => { const n = { ...d }; delete n.map; return n; }); }}>{t('removeMap')}</button>}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg,application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f); }} />
        </div>
        <div className="ms-sec">
          <div className="field-label">{t('placesOffMap')} <span className="muted">({offMap.length})</span></div>
          {!places.length ? <p className="muted small">{t('noPlaces')}</p> : !offMap.length ? <p className="muted small">{t('allPlaced')}</p> : (
            <>
              <p className="muted small">{t('placeHint')}</p>
              {offMap.map((p) => (
                <button key={p.id} className={`ms-place ${placing === p.id ? 'on' : ''}`} disabled={!map} onClick={() => setPlacing(placing === p.id ? null : p.id)}>
                  <span style={{ color: CARD_COLORS.place, display: 'inline-flex' }}><CardIcon type="place" size={15} /></span> {p.title || t('untitled')}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="ms-sec">
          <div className="field-label">{t('journeys')}</div>
          <div className="seg small-seg">
            <button className={mode === 'story' ? 'on' : ''} onClick={() => set({ timeMode: 'story' })}>{t('storyTime')}</button>
            <button className={mode === 'chapter' ? 'on' : ''} onClick={() => set({ timeMode: 'chapter' })}>{t('chapterOrder')}</button>
          </div>
          <p className="muted small">{t('journeysHint')}</p>
          {chars.map((c) => {
            const n = journeyOf(doc, c.id, mode).length;
            return (
              <label key={c.id} className="fp-row ms-journey">
                <input type="checkbox" checked={journeys.includes(c.id)} onChange={() => toggleJourney(c.id)} />
                <span className="ms-swatch" style={{ background: colorOf(c.id) }} />
                <span className="grow" dir="auto">{c.title || t('untitled')}</span>
                <span className="muted small">{n}</span>
              </label>
            );
          })}
        </div>
      </aside>

      {!map ? (
        <div className="map-empty">
          <p>{t('mapEmpty')}</p>
          <button className="btn primary" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? t('mapLoading') : t('uploadMap')}</button>
        </div>
      ) : (
        <div ref={wrap} className={`map-wrap ${placing ? 'placing' : ''}`} dir="ltr"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
          <img className="map-img" src={map.image} alt="" draggable={false}
            style={{ width: map.w, height: map.h, transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.k})` }} />
          <svg className="map-svg" width={size.w} height={size.h}>
            {journeys.map((id, ji) => {
              if (!chars.find((c) => c.id === id)) return null;
              const pts = journeyOf(doc, id, mode);
              const off = (ji - (journeys.length - 1) / 2) * 5;
              const sp = pts.map((p) => { const s = toScreen(posOf(p.place).fx, posOf(p.place).fy); return { ...s, x: s.x + off, y: s.y + off, ev: p.event }; });
              const col = colorOf(id);
              return (
                <g key={id}>
                  {sp.slice(1).map((b, i) => {
                    const a = sp[i];
                    const mx = a.x + (b.x - a.x) * 0.55, my = a.y + (b.y - a.y) * 0.55;
                    const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
                    const dashed = b.ev.reality && b.ev.reality !== 'real';
                    return (
                      <g key={i}>
                        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={col} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={dashed ? '2 8' : undefined} opacity={0.9} />
                        <g transform={`translate(${mx} ${my}) rotate(${ang})`}>
                          <circle r={10} fill={col} stroke="var(--surface)" strokeWidth={1.5} />
                          <path d="M -4 -5 L 5 0 L -4 5 z" fill="#fbf1e2" />
                        </g>
                        <text x={mx} y={my - 14} textAnchor="middle" fontSize="12" fontWeight="700" fill={col} stroke="var(--surface)" strokeWidth={3} paintOrder="stroke">{i + 1}</text>
                      </g>
                    );
                  })}
                  {sp.map((p, i) => (
                    <g key={'n' + i}>
                      <circle cx={p.x} cy={p.y} r={5} fill={col} stroke="var(--surface)" strokeWidth={2} />
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
          {onMap.map((p) => {
            const { fx, fy } = posOf(p);
            const s = toScreen(fx, fy);
            const sel = selection?.id === p.id;
            return (
              <div key={p.id} className={`pin ${sel ? 'selected' : ''}`} style={{ left: s.x, top: s.y }}
                onPointerDown={(e) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); pan.current = { sx: e.clientX, sy: e.clientY, x: 0, y: 0, moved: false }; setDragPin({ id: p.id, fx: p.mapX!, fy: p.mapY! }); }}
                onPointerMove={(e) => { const pc = pan.current; if (pc && Math.abs(e.clientX - pc.sx) + Math.abs(e.clientY - pc.sy) > 3) pc.moved = true; if (pc?.moved) onPointerMove(e); }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  const moved = pan.current?.moved;
                  if (moved) onPointerUp(e); else { setDragPin(null); pan.current = null; set({ selection: { kind: 'card', id: p.id } }); }
                }}
                title={`${p.title}${eventsAt.get(p.id) ? ` · ${eventsAt.get(p.id)} ${t('eventsHere')}` : ''}`}
              >
                <svg width="26" height="34" viewBox="0 0 26 34"><path d="M13 33s11-10.5 11-19A11 11 0 0 0 2 14c0 8.5 11 19 11 19z" fill={CARD_COLORS.place} stroke="var(--surface)" strokeWidth="2" /><circle cx="13" cy="13" r="4.2" fill="var(--surface)" /></svg>
                <span className="pin-label" dir="auto">{p.title || t('untitled')}</span>
              </div>
            );
          })}
          {placing && <div className="placing-tip">{t('clickToPlace')}: <b>{places.find((p) => p.id === placing)?.title}</b> <button className="link-btn" onClick={() => setPlacing(null)}>{t('cancel')}</button></div>}
          <div className="map-tools">
            <button className="tool-btn" onClick={() => setVp((v) => ({ k: v.k * 1.25, x: size.w / 2 - (size.w / 2 - v.x) * 1.25, y: size.h / 2 - (size.h / 2 - v.y) * 1.25 }))}><Icon.plus /></button>
            <button className="tool-btn" onClick={() => setVp((v) => ({ k: v.k / 1.25, x: size.w / 2 - (size.w / 2 - v.x) / 1.25, y: size.h / 2 - (size.h / 2 - v.y) / 1.25 }))}>−</button>
            <button className="tool-btn" onClick={fit}>{t('fit')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
