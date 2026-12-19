import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, useInternalNode, type EdgeProps, type InternalNode } from '@xyflow/react';
import { useStore } from './store';

function center(n: InternalNode) {
  const w = n.measured.width || 220, h = n.measured.height || 80;
  return { x: n.internals.positionAbsolute.x + w / 2, y: n.internals.positionAbsolute.y + h / 2, w, h };
}
/** Point where the line from the card center toward (tx,ty) leaves the card rectangle. */
function border(c: { x: number; y: number; w: number; h: number }, tx: number, ty: number, pad = 4) {
  const dx = tx - c.x, dy = ty - c.y;
  if (!dx && !dy) return { x: c.x, y: c.y };
  const sx = (c.w / 2 + pad) / Math.abs(dx || 1e-9), sy = (c.h / 2 + pad) / Math.abs(dy || 1e-9);
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}

function TypedEdge({ id, source, target, data, selected }: EdgeProps) {
  const sn = useInternalNode(source), tn = useInternalNode(target);
  const link = useStore((s) => s.doc.links.find((l) => l.id === id));
  const lt = useStore((s) => s.doc.lineTypes.find((l) => l.id === link?.typeId));
  if (!sn || !tn || !link || !lt) return null;
  const a = center(sn), b = center(tn);
  const off = (data?.offset as number) || 0;
  // control point perpendicular to the middle of the line
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  const cx = mx + nx * off * 2, cy = my + ny * off * 2;
  const p1 = border(a, off ? cx : b.x, off ? cy : b.y);
  const p2 = border(b, off ? cx : a.x, off ? cy : a.y, lt.arrow ? 6 : 4);
  const path = off ? `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}` : `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
  const lx = off ? 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x : (p1.x + p2.x) / 2;
  const ly = off ? 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y : (p1.y + p2.y) / 2;
  const dash = lt.style === 'dashed' ? '9 6' : lt.style === 'dotted' ? '1.5 6' : undefined;
  const markerId = `arrow-${lt.id}`;
  return (
    <>
      {lt.arrow && (
        <defs>
          <marker id={markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={lt.color} />
          </marker>
        </defs>
      )}
      <BaseEdge
        id={id} path={path} interactionWidth={18}
        markerEnd={lt.arrow ? `url(#${markerId})` : undefined}
        style={{ stroke: lt.color, strokeWidth: selected ? 3.5 : 2.2, strokeDasharray: dash, strokeLinecap: 'round', opacity: selected ? 1 : 0.9 }}
      />
      {link.label && (
        <EdgeLabelRenderer>
          <div className={`edge-label ${selected ? 'selected' : ''}`} dir="auto"
            style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)`, borderColor: lt.color, color: lt.color }}
            onClick={() => useStore.getState().set({ selection: { kind: 'link', id } })}>
            {link.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
export default memo(TypedEdge);
