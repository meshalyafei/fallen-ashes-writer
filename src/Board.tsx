import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap, useNodesState, ConnectionMode, useReactFlow,
  type Node, type Edge, type Connection,
} from '@xyflow/react';
import { useStore, CARD_COLORS, lineTypeName } from './store';
import { useT } from './i18n';
import CardNode from './CardNode';
import TypedEdge from './TypedEdge';
import { CardIcon } from './Icons';
import { CARD_TYPES, type CardType, type LineType } from './types';

const nodeTypes = { card: CardNode };
const edgeTypes = { typed: TypedEdge };

type Pending = { source: string; target: string; x: number; y: number };
type AddMenu = { x: number; y: number; fx: number; fy: number };

const VP_KEY = 'ashes-viewport';

export default function Board() {
  const t = useT();
  const cards = useStore((s) => s.doc.cards);
  const links = useStore((s) => s.doc.links);
  const lineTypes = useStore((s) => s.doc.lineTypes);
  const filters = useStore((s) => s.doc.filters);
  const selection = useStore((s) => s.selection);
  const store = useStore.getState;
  const rf = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [addMenu, setAddMenu] = useState<AddMenu | null>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);

  const visibleCards = useMemo(() => cards.filter((c) => filters.cards[c.type] !== false), [cards, filters]);

  useEffect(() => {
    setNodes((prev) => {
      const pm = new Map(prev.map((n) => [n.id, n]));
      return visibleCards.map((c) => {
        const p = pm.get(c.id);
        return {
          ...(p || {}),
          id: c.id, type: 'card', data: {},
          position: p?.dragging ? p.position : { x: c.x, y: c.y },
          selected: selection?.kind === 'card' ? selection.id === c.id : (p?.selected ?? false),
        } as Node;
      });
    });
  }, [visibleCards, selection]);

  const edges: Edge[] = useMemo(() => {
    const vis = new Set(visibleCards.map((c) => c.id));
    const shown = links.filter((l) => filters.lines[l.typeId] !== false && vis.has(l.source) && vis.has(l.target));
    // spread parallel lines between the same two cards
    const groups = new Map<string, string[]>();
    for (const l of shown) {
      const k = [l.source, l.target].sort().join('|');
      groups.set(k, [...(groups.get(k) || []), l.id]);
    }
    return shown.map((l) => {
      const g = groups.get([l.source, l.target].sort().join('|'))!;
      const idx = g.indexOf(l.id);
      const offset = (idx - (g.length - 1) / 2) * 36 * (l.source < l.target ? 1 : -1);
      return { id: l.id, source: l.source, target: l.target, type: 'typed', data: { offset }, selected: selection?.kind === 'link' && selection.id === l.id };
    });
  }, [links, filters, visibleCards, selection]);


  const onNodeDragStop = useCallback((_e: any, _n: Node, dragged: Node[]) => {
    const pos = new Map(dragged.map((n) => [n.id, n.position]));
    store().mutate((d) => ({ ...d, cards: d.cards.map((c) => (pos.has(c.id) ? { ...c, x: Math.round(pos.get(c.id)!.x), y: Math.round(pos.get(c.id)!.y) } : c)) }));
  }, []);

  const onConnect = useCallback((c: Connection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    const r = wrapRef.current!.getBoundingClientRect();
    setPending({ source: c.source, target: c.target, x: mouse.current.x - r.left, y: mouse.current.y - r.top });
  }, []);

  const savedVp = useMemo(() => { try { return JSON.parse(localStorage.getItem(VP_KEY) || 'null'); } catch { return null; } }, []);

  return (
    <div className="board" ref={wrapRef} dir="ltr" onMouseMove={(e) => { mouse.current = { x: e.clientX, y: e.clientY }; }} onMouseUp={(e) => { mouse.current = { x: e.clientX, y: e.clientY }; }}>
      <ReactFlow
        nodes={nodes} edges={edges}
        nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        connectionLineStyle={{ stroke: 'var(--accent)', strokeWidth: 2, strokeDasharray: '6 4' }}
        onNodeClick={(_e, n) => store().set({ selection: { kind: 'card', id: n.id } })}
        onEdgeClick={(_e, ed) => store().set({ selection: { kind: 'link', id: ed.id } })}
        onPaneClick={(e) => {
          setPending(null);
          if (e.detail === 2) {
            const r = wrapRef.current!.getBoundingClientRect();
            const f = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
            setAddMenu({ x: e.clientX - r.left, y: e.clientY - r.top, fx: f.x, fy: f.y });
          } else { setAddMenu(null); store().set({ selection: null, fullPage: false }); }
        }}
        onMoveEnd={(_e, vp) => localStorage.setItem(VP_KEY, JSON.stringify(vp))}
        defaultViewport={savedVp || { x: 200, y: 120, zoom: 1 }}
        zoomOnDoubleClick={false}
        deleteKeyCode={null}
        minZoom={0.15} maxZoom={2.5}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={28} size={1.4} color="var(--grid)" />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap position="bottom-right" pannable zoomable nodeColor={(n) => CARD_COLORS[(cards.find((c) => c.id === n.id)?.type || 'thing') as CardType]} maskColor="var(--minimap-mask)" />
      </ReactFlow>
      {!cards.length && <div className="empty-hint">{t('emptyHint')}</div>}
      {pending && <ConnectMenu p={pending} onDone={() => setPending(null)} lineTypes={lineTypes} />}
      {addMenu && (
        <div className="pop-menu" style={{ left: addMenu.x, top: addMenu.y }} dir={useStore.getState().lang === 'ar' ? 'rtl' : 'ltr'}>
          {CARD_TYPES.map((ct) => (
            <button key={ct} onClick={() => {
              const id = store().addCard(ct, addMenu.fx - 110, addMenu.fy - 30);
              store().set({ selection: { kind: 'card', id } });
              setAddMenu(null);
            }}><span className="sw" style={{ color: CARD_COLORS[ct] }}><CardIcon type={ct} /></span> {t(ct)}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function fits(lt: LineType, a: CardType, b: CardType) {
  const okFrom = !lt.from?.length || lt.from.includes(a);
  const okTo = !lt.to?.length || lt.to.includes(b);
  return okFrom && okTo;
}

function ConnectMenu({ p, onDone, lineTypes }: { p: Pending; onDone: () => void; lineTypes: LineType[] }) {
  const t = useT();
  const st = useStore.getState();
  const lang = useStore((s) => s.lang);
  const a = st.doc.cards.find((c) => c.id === p.source)!;
  const b = st.doc.cards.find((c) => c.id === p.target)!;
  if (!a || !b) return null;
  const forward = lineTypes.filter((lt) => (lt.from?.length || lt.to?.length) && fits(lt, a.type, b.type));
  const backward = lineTypes.filter((lt) => (lt.from?.length || lt.to?.length) && !fits(lt, a.type, b.type) && fits(lt, b.type, a.type));
  const suggested = [...forward, ...backward];
  const others = lineTypes.filter((lt) => !suggested.includes(lt));
  const pick = (lt: LineType) => {
    const swap = !forward.includes(lt) && backward.includes(lt);
    const id = st.addLink({ typeId: lt.id, source: swap ? b.id : a.id, target: swap ? a.id : b.id, label: '', note: '' });
    if (!lt.builtin || lt.id === 'rel') st.set({ selection: { kind: 'link', id } });
    onDone();
  };
  const row = (lt: LineType) => (
    <button key={lt.id} onClick={() => pick(lt)}>
      <svg width="34" height="10"><line x1="2" y1="5" x2="32" y2="5" stroke={lt.color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={lt.style === 'dashed' ? '7 5' : lt.style === 'dotted' ? '1 5' : undefined} /></svg>
      {lineTypeName(lt, t)}
    </button>
  );
  return (
    <div className="pop-menu connect" style={{ left: p.x, top: p.y }} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="pop-title">{t('chooseLine')}</div>
      <div className="pop-sub">{a.title || t('untitled')} ⟷ {b.title || t('untitled')}</div>
      {suggested.length > 0 && <div className="pop-sec">{t('suggested')}</div>}
      {suggested.map(row)}
      {others.length > 0 && <div className="pop-sec">{t('others')}</div>}
      {others.map(row)}
      <button className="subtle" onClick={onDone}>{t('cancel')}</button>
    </div>
  );
}
